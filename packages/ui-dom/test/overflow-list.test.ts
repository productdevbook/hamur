// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import {
  OVERFLOW_LIST_NOT_FLEX_WARNING,
  OVERFLOW_LIST_NO_INDICATOR_WARNING,
  OVERFLOW_LIST_PINNED_FIT_WARNING,
} from '@hamur/ui-core'
import { OverflowListController } from '../src/overflow-list'
import type { OverflowListControllerParams, OverflowListItemParams } from '../src/overflow-list'
import {
  OVERFLOW_LIST_INDICATOR_MARKER,
  OVERFLOW_LIST_ITEM_MARKER,
  getOverflowListPrehydrationScript,
} from '../src/overflow-list-prehydration'

/**
 * The controller against a fake geometry: a row of 50 px Items with a 10 px gap and a 30 px
 * Indicator, in a Root whose content box the test sets with `setWidth`. A recorded
 * `ResizeObserver` lets the test fire resizes. The test plays the adapter.
 */

class RecordedResizeObserver {
  static instances: RecordedResizeObserver[] = []
  observed = new Map<Element, ResizeObserverOptions | undefined>()
  disconnected = false

  constructor(public callback: ResizeObserverCallback) {
    RecordedResizeObserver.instances.push(this)
  }

  observe(element: Element, options?: ResizeObserverOptions) {
    this.observed.set(element, options)
  }

  unobserve(element: Element) {
    this.observed.delete(element)
  }

  disconnect() {
    this.disconnected = true
    this.observed.clear()
  }

  fire(targets: Element[]) {
    this.callback(
      targets.map((target) => ({ target }) as ResizeObserverEntry),
      this as unknown as ResizeObserver,
    )
  }
}

const styles = new Map<Element, Partial<CSSStyleDeclaration>>()
let warnSpy: ReturnType<typeof vi.spyOn>
let rootWidth = 0

function frame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))
}

function flush() {
  return new Promise<void>((resolve) => queueMicrotask(resolve))
}

function setWidth(element: HTMLElement, width: number | (() => number)) {
  const read = typeof width === 'function' ? width : () => width
  element.getBoundingClientRect = () =>
    ({ width: read(), height: 20, top: 0, left: 0, right: read(), bottom: 20 }) as DOMRect
}

beforeEach(() => {
  RecordedResizeObserver.instances = []
  ;(window as any).ResizeObserver = RecordedResizeObserver
  const owners = new Set<typeof globalThis>([window as unknown as typeof globalThis, globalThis])
  owners.forEach((owner) => {
    const original = owner.getComputedStyle.bind(owner)
    vi.spyOn(owner, 'getComputedStyle').mockImplementation((element, pseudo) => {
      const style = original(element, pseudo)
      const overrides = styles.get(element)
      if (!overrides) {
        return style
      }
      return new Proxy(style, {
        get: (target, property) =>
          property in overrides
            ? overrides[property as keyof CSSStyleDeclaration]
            : (target as any)[property],
      })
    })
  })
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  document.body.innerHTML = ''
  delete (window as any).ResizeObserver
  delete (document as any).fonts
  styles.clear()
  vi.restoreAllMocks()
  resetWarnings()
})

interface SetupOptions {
  count?: number
  width?: number
  indicator?: boolean
  alwaysVisible?: boolean
  indicatorWidth?: () => number
  items?: Record<number, Partial<OverflowListItemParams>>
  params?: Partial<OverflowListControllerParams>
  display?: string
}

function setup(options: SetupOptions = {}) {
  const { count = 5, width = 290, indicator: withIndicator = true } = options
  const changes: Array<{ values: Array<string | undefined>; reason: string }> = []
  const params: OverflowListControllerParams = {
    orientation: 'horizontal',
    collapseFrom: 'end',
    maxVisibleItems: undefined,
    labels: undefined,
    onHiddenItemsChange: (hiddenItems, details) => {
      changes.push({ values: hiddenItems.map((entry) => entry.value), reason: details.reason })
    },
    ...options.params,
  }
  const controller = new OverflowListController(() => params)

  const root = document.createElement('div')
  rootWidth = width
  Object.defineProperty(root, 'clientWidth', { get: () => rootWidth })
  Object.defineProperty(root, 'clientHeight', { get: () => 20 })
  setWidth(root, () => rootWidth)
  styles.set(root, { display: options.display ?? 'flex', columnGap: '10px' })
  document.body.append(root)

  const keys: object[] = []
  const items = Array.from({ length: count }, (_, index) => {
    const value = String.fromCharCode(65 + index)
    const element = document.createElement('div')
    const button = document.createElement('button')
    button.textContent = value
    element.append(button)
    setWidth(element, 50)
    root.append(element)
    const key = {}
    keys.push(key)
    controller.registerItem(key, element, {
      value,
      pinned: false,
      priority: 0,
      ...options.items?.[index],
    })
    return element
  })

  let indicator: HTMLElement | null = null
  if (withIndicator) {
    indicator = document.createElement('div')
    const trigger = document.createElement('button')
    trigger.textContent = 'More'
    indicator.append(trigger)
    setWidth(indicator, options.indicatorWidth ?? 30)
    root.append(indicator)
    controller.registerIndicator(indicator, { alwaysVisible: options.alwaysVisible ?? false })
  }

  const hidden = () =>
    items.flatMap((element, index) =>
      element.hasAttribute('hidden') ? [String.fromCharCode(65 + index)] : [],
    )

  return { controller, root, items, keys, indicator, params, changes, hidden }
}

const observer = () => RecordedResizeObserver.instances[0]

describe('the measuring pass', () => {
  it('shows every Item and hides the Indicator when they fit', () => {
    const { controller, root, indicator, hidden, changes } = setup({ width: 290 })
    controller.mount(root)

    expect(hidden()).toEqual([])
    expect(indicator).toHaveProperty('hidden', true)
    expect(controller.getSnapshot()).toMatchObject({ hiddenCount: 0, overflowing: false })
    expect(changes).toEqual([])
  })

  it('hides the Items that do not fit beside the Indicator and reports them as initial', () => {
    const { controller, root, indicator, hidden, changes } = setup({ width: 210 })
    controller.mount(root)

    expect(hidden()).toEqual(['D', 'E'])
    expect(indicator).toHaveProperty('hidden', false)
    expect(controller.getSnapshot()).toMatchObject({
      hiddenCount: 2,
      overflowing: true,
      indicatorHidden: false,
      committed: true,
    })
    expect(controller.getHiddenItems()).toEqual([
      { value: 'D', index: 3 },
      { value: 'E', index: 4 },
    ])
    expect(changes).toEqual([{ values: ['D', 'E'], reason: 'initial' }])
  })

  it('notifies subscribers on a commit', () => {
    const { controller, root } = setup({ width: 210 })
    const listener = vi.fn()
    controller.subscribe(listener)
    controller.mount(root)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('commits the cap with priority when the Root has no size', () => {
    const { controller, root, hidden, changes } = setup({
      width: 0,
      items: { 3: { priority: 5 }, 4: { priority: 5 } },
      params: { maxVisibleItems: 3 },
    })
    controller.mount(root)

    expect(hidden()).toEqual(['B', 'C'])
    expect(changes).toEqual([{ values: ['B', 'C'], reason: 'initial' }])
  })

  it('names the trigger with the hidden count', () => {
    const { controller, root } = setup({
      width: 210,
      params: { labels: { indicator: '{count} more' } },
    })
    controller.mount(root)
    expect(controller.getIndicatorState({ alwaysVisible: false })).toEqual({
      hidden: false,
      hiddenCount: 2,
      label: '2 more',
    })
  })
})

describe('the render-order layout', () => {
  it('applies the cap by render order, ignoring priority, before the first commit', () => {
    const controller = new OverflowListController(() => ({
      orientation: 'horizontal',
      collapseFrom: 'end',
      maxVisibleItems: 3,
      labels: undefined,
      onHiddenItemsChange: undefined,
    }))
    const priorities = [0, 0, 0, 5, 5]
    const keys = priorities.map(() => ({}))
    const rendered = keys.map((key, index) =>
      controller.getItemHidden(key, {
        value: String(index),
        pinned: false,
        priority: priorities[index],
      }),
    )
    expect(rendered).toEqual([false, false, false, true, true])
    expect(controller.getItemHidden(keys[4], { value: '4', pinned: false, priority: 5 })).toBe(true)
    expect(controller.getIndicatorState({ alwaysVisible: false })).toMatchObject({
      hidden: false,
      hiddenCount: 2,
    })
  })
})

describe('observers', () => {
  it('observes the Root, the shown Items and the Indicator, and listens for fonts', () => {
    const fonts = new EventTarget()
    const add = vi.spyOn(fonts, 'addEventListener')
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts })
    const { controller, root, items, indicator } = setup({ width: 210 })
    controller.mount(root)

    const { observed } = observer()
    expect(observed.get(root)).toEqual({ box: 'border-box' })
    expect(items.map((item) => observed.has(item))).toEqual([true, true, true, false, false])
    expect(observed.has(indicator!)).toBe(true)
    expect(add).toHaveBeenCalledWith('loadingdone', expect.any(Function))
  })

  it('disconnects the observer and the font listener on dispose', () => {
    const fonts = new EventTarget()
    const remove = vi.spyOn(fonts, 'removeEventListener')
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts })
    const { controller, root } = setup({ width: 210 })
    controller.mount(root)
    controller.dispose()

    expect(observer().disconnected).toBe(true)
    expect(remove).toHaveBeenCalledWith('loadingdone', expect.any(Function))
  })

  it('measures again when the fonts load', () => {
    const fonts = new EventTarget()
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts })
    const { controller, root, hidden } = setup({ width: 290 })
    controller.mount(root)
    expect(hidden()).toEqual([])

    rootWidth = 210
    fonts.dispatchEvent(new Event('loadingdone'))
    expect(hidden()).toEqual(['D', 'E'])
  })

  it('measures on a resize and reports container-resize', () => {
    const { controller, root, hidden, changes } = setup({ width: 210 })
    controller.mount(root)

    rootWidth = 290
    observer().fire([root])

    expect(hidden()).toEqual([])
    expect(changes.at(-1)).toEqual({ values: [], reason: 'container-resize' })
  })

  it('skips a resize entry whose size did not change', () => {
    const { controller, root, changes } = setup({ width: 210 })
    const listener = vi.fn()
    controller.mount(root)
    controller.subscribe(listener)

    observer().fire([root])
    expect(listener).not.toHaveBeenCalled()
    expect(changes).toHaveLength(1)
  })

  it('observes an Item shown inside the observer loop in the next frame', async () => {
    const { controller, root, items } = setup({ width: 210 })
    controller.mount(root)

    rootWidth = 290
    observer().fire([root])
    expect(observer().observed.has(items[4])).toBe(false)

    await frame()
    expect(observer().observed.has(items[4])).toBe(true)
  })

  it('runs at most two passes in a frame and the next in the following frame', async () => {
    const { controller, root, hidden } = setup({ width: 290 })
    controller.mount(root)

    rootWidth = 210
    observer().fire([root])
    expect(hidden()).toEqual(['D', 'E'])

    rootWidth = 150
    observer().fire([root])
    expect(hidden()).toEqual(['D', 'E'])

    await frame()
    await frame()
    expect(hidden()).toEqual(['C', 'D', 'E'])
  })
})

describe('convergence', () => {
  it('keeps the set with more hidden Items when the Indicator size makes the set oscillate', async () => {
    let controllerRef: OverflowListController | null = null
    const indicatorWidth = () => (controllerRef?.getSnapshot().hiddenCount === 1 ? 80 : 30)
    const { controller, root, hidden } = setup({ width: 280, indicatorWidth })
    controllerRef = controller

    controller.mount(root)
    expect(hidden()).toEqual(['E'])

    await flush()
    expect(hidden()).toEqual(['D', 'E'])

    await frame()
    await flush()
    expect(hidden()).toEqual(['D', 'E'])

    await frame()
    await flush()
    expect(hidden()).toEqual(['D', 'E'])
  })
})

describe('focus', () => {
  it('moves focus from an Item about to hide to the Indicator', () => {
    const { controller, root, items, indicator } = setup({ width: 290 })
    controller.mount(root)
    const button = items[4].querySelector('button')!
    button.focus()

    rootWidth = 210
    observer().fire([root])

    expect(document.activeElement).toBe(indicator!.querySelector('button'))
  })

  it('moves focus to the last shown Item before it without a focusable Indicator', () => {
    const { controller, root, items } = setup({ width: 290, indicator: false })
    controller.mount(root)
    items[4].querySelector('button')!.focus()

    rootWidth = 230
    observer().fire([root])

    expect(document.activeElement).toBe(items[3].querySelector('button'))
  })

  it('keeps a focused Indicator shown while nothing hides', () => {
    const { controller, root, indicator } = setup({ width: 210 })
    controller.mount(root)
    indicator!.querySelector('button')!.focus()

    rootWidth = 1000
    observer().fire([root])

    expect(controller.getSnapshot().hiddenCount).toBe(0)
    expect(indicator).toHaveProperty('hidden', false)
  })

  it('keeps an Indicator whose trigger is expanded', () => {
    const { controller, root, indicator } = setup({ width: 210 })
    controller.mount(root)
    indicator!.querySelector('button')!.setAttribute('aria-expanded', 'true')

    rootWidth = 1000
    observer().fire([root])

    expect(indicator).toHaveProperty('hidden', false)
  })
})

describe('warnings', () => {
  it('warns when Items hide without an Indicator', () => {
    const { controller, root } = setup({ width: 170, indicator: false })
    controller.mount(root)
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining(OVERFLOW_LIST_NO_INDICATOR_WARNING),
    )
  })

  it('warns when the Root is neither flex nor grid', () => {
    const { controller, root } = setup({ display: 'block' })
    controller.mount(root)
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining(OVERFLOW_LIST_NOT_FLEX_WARNING))
  })

  it('warns once when the pinned Items do not fit', () => {
    const { controller, root } = setup({ width: 60, items: { 4: { pinned: true } } })
    controller.mount(root)
    controller.measure()
    expect(
      warnSpy.mock.calls.filter((call) =>
        String(call[0]).includes(OVERFLOW_LIST_PINNED_FIT_WARNING),
      ),
    ).toHaveLength(1)
  })
})

function serverRow(width: number, alwaysVisible = false) {
  const root = document.createElement('div')
  root.setAttribute('data-orientation', 'horizontal')
  Object.defineProperty(root, 'clientWidth', { get: () => width })
  styles.set(root, { columnGap: '10px', paddingLeft: '0px', paddingRight: '0px' })
  const items = Array.from({ length: 5 }, (_, index) => {
    const item = document.createElement('div')
    item.setAttribute(OVERFLOW_LIST_ITEM_MARKER, index === 0 ? '1' : '0')
    setWidth(item, 50)
    root.append(item)
    return item
  })
  const indicator = document.createElement('div')
  indicator.setAttribute(OVERFLOW_LIST_INDICATOR_MARKER, alwaysVisible ? 'always' : '')
  setWidth(indicator, 30)
  root.append(indicator)
  document.body.append(root)
  return { root, items, indicator }
}

function run(root: HTMLElement, script: string) {
  const element = document.createElement('script')
  root.append(element)
  Object.defineProperty(document, 'currentScript', { value: element, configurable: true })
  try {
    // eslint-disable-next-line no-new-func
    new Function(script)()
  } finally {
    delete (document as any).currentScript
  }
}

describe('getOverflowListPrehydrationScript', () => {
  it('hides the Items that do not fit and writes the count on the Indicator', () => {
    const { root, items, indicator } = serverRow(210)
    run(
      root,
      getOverflowListPrehydrationScript({ collapseFrom: 'end', maxVisibleItems: undefined }),
    )

    expect(items.map((item) => item.hasAttribute('hidden'))).toEqual([
      false,
      false,
      false,
      true,
      true,
    ])
    expect(indicator.getAttribute('data-hidden-count')).toBe('2')
    expect(indicator.hasAttribute('hidden')).toBe(false)
  })

  it('hides the Indicator when every Item fits', () => {
    const { root, items, indicator } = serverRow(290)
    run(
      root,
      getOverflowListPrehydrationScript({ collapseFrom: 'end', maxVisibleItems: undefined }),
    )

    expect(items.some((item) => item.hasAttribute('hidden'))).toBe(false)
    expect(indicator.hasAttribute('hidden')).toBe(true)
  })

  it('applies priority, the collapse side and the cap', () => {
    const { root, items, indicator } = serverRow(1000)
    run(root, getOverflowListPrehydrationScript({ collapseFrom: 'start', maxVisibleItems: 3 }))

    expect(items.map((item) => item.hasAttribute('hidden'))).toEqual([
      false,
      true,
      true,
      false,
      false,
    ])
    expect(indicator.getAttribute('data-hidden-count')).toBe('2')
  })

  it('leaves the row alone when the Root has no size', () => {
    const { root, items, indicator } = serverRow(0)
    items[4].setAttribute('hidden', '')
    run(
      root,
      getOverflowListPrehydrationScript({ collapseFrom: 'end', maxVisibleItems: undefined }),
    )

    expect(items[4].hasAttribute('hidden')).toBe(true)
    expect(indicator.hasAttribute('data-hidden-count')).toBe(false)
  })
})
