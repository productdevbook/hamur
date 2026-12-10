// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import { SegmentGroupController } from '../src/segment-group'
import type { SegmentGroupControllerParams } from '../src/segment-group'
import { segmentGroupIndicatorPrehydrationScript } from '../src/segment-group-prehydration'
import { tabsIndicatorPrehydrationScript } from '../src/tabs-prehydration'

let resizeCallbacks: Array<() => void> = []
let observed: Set<Element>
let warnSpy: ReturnType<typeof vi.spyOn>

class FakeResizeObserver {
  private readonly callback: () => void

  constructor(callback: () => void) {
    this.callback = callback
    resizeCallbacks.push(callback)
  }

  observe(element: Element) {
    observed.add(element)
  }

  unobserve(element: Element) {
    observed.delete(element)
  }

  disconnect() {
    resizeCallbacks = resizeCallbacks.filter((callback) => callback !== this.callback)
    observed.clear()
  }
}

interface Box {
  left: number
  top: number
  width: number
  height: number
}

function layout(element: HTMLElement, box: Box, parent: HTMLElement | null) {
  Object.defineProperties(element, {
    offsetLeft: { configurable: true, get: () => box.left },
    offsetTop: { configurable: true, get: () => box.top },
    offsetWidth: { configurable: true, get: () => box.width },
    offsetHeight: { configurable: true, get: () => box.height },
    offsetParent: { configurable: true, get: () => parent },
  })
  element.getBoundingClientRect = () =>
    ({
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
      right: box.left + box.width,
      bottom: box.top + box.height,
      x: box.left,
      y: box.top,
      toJSON() {},
    }) as DOMRect
}

const WIDTHS: Record<string, number> = { day: 56, week: 64, month: 72 }

interface SetupOptions extends Partial<SegmentGroupControllerParams> {
  values?: string[]
  indicator?: boolean
  inForm?: boolean
  label?: boolean
}

function setup(options: SetupOptions = {}) {
  const {
    values = ['day', 'week', 'month'],
    indicator = true,
    inForm = false,
    label = true,
    ...overrides
  } = options
  const onValueChange = vi.fn()
  const params: SegmentGroupControllerParams = {
    value: 'week',
    defaultValue: 'week',
    orientation: 'horizontal',
    direction: 'ltr',
    form: undefined,
    readOnly: false,
    controlled: false,
    hasValueChangeHandler: true,
    setValue(value, eventDetails) {
      onValueChange(value, eventDetails)
      if (eventDetails.isCanceled || params.controlled) {
        return
      }
      params.value = value
      render()
    },
    ...overrides,
  }

  const form = document.createElement('form')
  const root = document.createElement('div')
  root.setAttribute('role', 'radiogroup')
  if (label) {
    root.setAttribute('aria-label', 'View')
  }
  ;(inForm ? form : document.body).append(root)
  if (inForm) {
    document.body.append(form)
  }
  layout(root, { left: 0, top: 0, width: 198, height: 36 }, null)
  Object.defineProperties(root, {
    scrollWidth: { configurable: true, get: () => 198 },
    scrollHeight: { configurable: true, get: () => 36 },
  })

  const indicatorElement = document.createElement('span')
  if (indicator) {
    root.append(indicatorElement)
  }

  let left = 3
  const items = values.map((value) => {
    const item = document.createElement('span')
    item.setAttribute('role', 'radio')
    item.textContent = value
    const input = document.createElement('input')
    input.type = 'radio'
    input.name = 'view'
    input.value = value
    root.append(item, input)
    const box = { left, top: 3, width: WIDTHS[value] ?? 40, height: 30 }
    if (params.orientation === 'vertical') {
      box.left = 3
      box.top = left
    }
    layout(item, box, root)
    left += box.width
    return { value, item, input, box }
  })

  const controller = new SegmentGroupController(() => params)

  function render() {
    items.forEach(({ value, item }) => {
      if (Object.is(value, params.value)) {
        item.setAttribute('data-checked', '')
      } else {
        item.removeAttribute('data-checked')
      }
    })
    controller.sync()
  }

  render()
  const cleanups = items.map(({ item, value }) => controller.registerItem(item, value))
  const removeIndicator = indicator ? controller.registerIndicator(indicatorElement) : undefined
  controller.mount(root)

  return {
    controller,
    params,
    root,
    form,
    items,
    indicatorElement,
    onValueChange,
    cleanups,
    removeIndicator,
    set(value: unknown) {
      params.value = value
      render()
    },
    item(value: string) {
      return items.find((entry) => entry.value === value)!
    },
  }
}

function resize() {
  resizeCallbacks.forEach((callback) => callback())
}

function reset(form: HTMLFormElement, prevent = false) {
  const event = new Event('reset', { cancelable: true })
  if (prevent) {
    form.addEventListener('reset', (resetEvent) => resetEvent.preventDefault(), { once: true })
  }
  form.dispatchEvent(event)
  return event
}

function messages() {
  return warnSpy.mock.calls.map((call) => String(call[0]))
}

function run(script: string, current: HTMLScriptElement) {
  Object.defineProperty(document, 'currentScript', { configurable: true, value: current })
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    (element: Element) =>
      ({
        transform: 'none',
        translate: 'none',
        rotate: 'none',
        scale: 'none',
        width: `${(element as HTMLElement).offsetWidth}px`,
        height: `${(element as HTMLElement).offsetHeight}px`,
      }) as CSSStyleDeclaration,
  )
  new Function(script)()
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
  })
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  observed = new Set()
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  resizeCallbacks = []
  resetWarnings()
})

describe('SegmentGroupController: the Indicator', () => {
  it('measures the checked Item on mount, with no direction and no resizing', () => {
    const { controller } = setup()
    expect(controller.getSnapshot()).toMatchObject({
      geometry: { left: 59, top: 3, width: 64, height: 30 },
      activationDirection: 'none',
      resizing: false,
    })
  })

  it('measures nothing while no Indicator is registered', () => {
    const { controller } = setup({ indicator: false })
    expect(controller.getSnapshot().geometry).toBeNull()
  })

  it('has no geometry when no Item is checked', () => {
    const { controller } = setup({ value: null })
    expect(controller.getSnapshot().geometry).toBeNull()
  })

  it('moves to the newly checked Item with its direction and without resizing', () => {
    const group = setup()
    group.set('month')
    expect(group.controller.getSnapshot()).toMatchObject({
      geometry: { left: 123, width: 72 },
      activationDirection: 'right',
      resizing: false,
    })
    group.set('day')
    expect(group.controller.getSnapshot()).toMatchObject({
      geometry: { left: 3, width: 56 },
      activationDirection: 'left',
    })
  })

  it('reports down and up in a vertical group', () => {
    const group = setup({ orientation: 'vertical' })
    group.set('month')
    expect(group.controller.getSnapshot().activationDirection).toBe('down')
    group.set('week')
    expect(group.controller.getSnapshot().activationDirection).toBe('up')
  })

  it('treats the first value after none as a first measure', () => {
    const group = setup({ value: null })
    group.set('week')
    expect(group.controller.getSnapshot()).toMatchObject({
      geometry: { left: 59 },
      activationDirection: 'none',
      resizing: false,
    })
  })

  it('sets resizing for one frame when a resize changes the geometry', () => {
    const group = setup()
    group.set('month')
    expect(group.controller.getSnapshot().activationDirection).toBe('right')
    group.item('week').box.width = 80
    group.item('month').box.left = 139
    resize()
    expect(group.controller.getSnapshot()).toMatchObject({
      geometry: { left: 139 },
      resizing: true,
      activationDirection: 'none',
    })
    vi.advanceTimersToNextFrame()
    expect(group.controller.getSnapshot().resizing).toBe(false)
  })

  it('publishes nothing on a resize that changes no geometry', () => {
    const group = setup()
    const { version } = group.controller.getSnapshot()
    resize()
    expect(group.controller.getSnapshot().version).toBe(version)
  })

  it('re-measures as a resize when the orientation changes', () => {
    const group = setup()
    group.item('week').box.top = 40
    group.params.orientation = 'vertical'
    group.controller.sync()
    expect(group.controller.getSnapshot()).toMatchObject({ geometry: { top: 40 }, resizing: true })
  })

  it('follows the checked element when the Items are replaced', () => {
    const group = setup()
    group.cleanups.forEach((cleanup) => cleanup())
    const week = group.item('week')
    const replacement = document.createElement('span')
    replacement.setAttribute('data-checked', '')
    group.root.replaceChild(replacement, week.item)
    layout(replacement, { left: 70, top: 3, width: 64, height: 30 }, group.root)
    group.controller.registerItem(replacement, 'week')
    group.controller.sync()
    expect(group.controller.getSnapshot().geometry).toMatchObject({ left: 70 })
  })

  it('observes the Root and every registered Item', () => {
    const group = setup()
    expect(observed.has(group.root)).toBe(true)
    group.items.forEach(({ item }) => expect(observed.has(item)).toBe(true))
    group.cleanups[0]()
    expect(observed.has(group.items[0].item)).toBe(false)
  })

  it('starts over with no direction when the Indicator mounts again', () => {
    const group = setup()
    group.set('month')
    expect(group.controller.getSnapshot().activationDirection).toBe('right')
    group.removeIndicator!()
    expect(group.controller.getSnapshot().geometry).toBeNull()
    group.controller.registerIndicator(group.indicatorElement)
    expect(group.controller.getSnapshot()).toMatchObject({
      geometry: { left: 123 },
      activationDirection: 'none',
      resizing: false,
    })
  })

  it('gives a new version only when the snapshot changes', () => {
    const group = setup()
    const listener = vi.fn()
    group.controller.subscribe(listener)
    group.controller.sync()
    expect(listener).not.toHaveBeenCalled()
    group.set('day')
    expect(listener).toHaveBeenCalledTimes(1)
  })
})

describe('SegmentGroupController: form reset', () => {
  it('commits the default value in a task after the reset', () => {
    const group = setup({ inForm: true })
    group.set('month')
    const event = reset(group.form)
    expect(group.onValueChange).not.toHaveBeenCalled()
    vi.advanceTimersByTime(0)
    expect(group.onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = group.onValueChange.mock.calls[0]
    expect(value).toBe('week')
    expect(details.reason).toBe('none')
    expect(details.event).toBe(event)
    expect(group.item('week').input.checked).toBe(true)
    expect(group.item('month').input.checked).toBe(false)
  })

  it('keeps the value when a listener cancels the reset', () => {
    const group = setup({ inForm: true })
    group.set('month')
    reset(group.form, true)
    vi.advanceTimersByTime(0)
    expect(group.onValueChange).not.toHaveBeenCalled()
  })

  it('calls nothing when the value is already the default', () => {
    const group = setup({ inForm: true })
    reset(group.form)
    vi.advanceTimersByTime(0)
    expect(group.onValueChange).not.toHaveBeenCalled()
  })

  it('commits null when there is no default value and nothing was checked at mount', () => {
    const group = setup({ inForm: true, defaultValue: undefined, value: null })
    group.set('month')
    reset(group.form)
    vi.advanceTimersByTime(0)
    expect(group.onValueChange.mock.calls[0][0]).toBeNull()
  })

  it('commits the value at mount when there is no default value', () => {
    const group = setup({ inForm: true, defaultValue: undefined, value: 'week' })
    group.set('month')
    reset(group.form)
    vi.advanceTimersByTime(0)
    expect(group.onValueChange.mock.calls[0][0]).toBe('week')
  })

  it('writes the inputs from the rendered value when a controlled parent keeps its value', () => {
    const group = setup({ inForm: true, controlled: true, value: 'month' })
    group.item('month').input.checked = false
    group.item('week').input.checked = true
    reset(group.form)
    vi.advanceTimersByTime(0)
    expect(group.onValueChange.mock.calls[0][0]).toBe('week')
    expect(group.item('month').input.checked).toBe(true)
    expect(group.item('week').input.checked).toBe(false)
  })

  it('listens to the form named by `form`', () => {
    const group = setup({ form: 'outer' })
    const outer = document.createElement('form')
    outer.id = 'outer'
    document.body.append(outer)
    group.controller.dispose()
    group.controller.mount(group.root)
    group.set('month')
    reset(outer)
    vi.advanceTimersByTime(0)
    expect(group.onValueChange.mock.calls[0][0]).toBe('week')
  })

  it('ignores a reset after dispose', () => {
    const group = setup({ inForm: true })
    group.set('month')
    reset(group.form)
    group.controller.dispose()
    vi.advanceTimersByTime(0)
    reset(group.form)
    vi.advanceTimersByTime(0)
    expect(group.onValueChange).not.toHaveBeenCalled()
  })
})

describe('SegmentGroupController: warnings', () => {
  it('warns nothing for a named group of named Items', () => {
    setup()
    vi.advanceTimersByTime(0)
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('warns once, one tick after mount, when the group has no name', () => {
    setup({ label: false })
    expect(warnSpy).not.toHaveBeenCalled()
    vi.advanceTimersByTime(0)
    expect(messages().filter((message) => message.includes('the group has no'))).toHaveLength(1)
  })

  it('warns once per Item without a name', () => {
    const group = setup()
    group.items.forEach(({ item }) => {
      item.textContent = ''
    })
    group.item('day').item.setAttribute('aria-label', 'Day')
    vi.advanceTimersByTime(0)
    const itemWarnings = messages().filter((message) => message.includes('has no accessible'))
    expect(itemWarnings).toHaveLength(2)
    expect(itemWarnings[0]).toContain('"week"')
  })

  it('warns when an element with a role wraps an Item', () => {
    const controller = new SegmentGroupController(() => ({
      value: null,
      defaultValue: null,
      orientation: 'horizontal',
      direction: 'ltr',
      form: undefined,
      readOnly: false,
      controlled: false,
      hasValueChangeHandler: true,
      setValue() {},
    }))
    const root = document.createElement('div')
    const plain = document.createElement('div')
    const group = document.createElement('div')
    group.setAttribute('role', 'group')
    const first = document.createElement('span')
    const second = document.createElement('span')
    plain.append(first)
    group.append(second)
    root.append(plain, group)
    controller.mount(root)
    controller.registerItem(first, 'a')
    expect(warnSpy).not.toHaveBeenCalled()
    controller.registerItem(second, 'b')
    expect(messages()[0]).toContain('an element with a `role`')
  })

  it('warns at the second Indicator', () => {
    const group = setup()
    expect(warnSpy).not.toHaveBeenCalled()
    group.controller.registerIndicator(document.createElement('span'))
    expect(messages()[0]).toContain('more than one SegmentGroup.Indicator')
  })

  it('warns when two Items share a value', () => {
    const group = setup()
    group.controller.registerItem(document.createElement('span'), 'week')
    expect(messages()[0]).toContain('share the value "week"')
  })

  it.each([
    { name: 'without onValueChange', overrides: {}, warns: true },
    { name: 'read-only', overrides: { readOnly: true }, warns: false },
    { name: 'with onValueChange', overrides: { hasValueChangeHandler: true }, warns: false },
  ])('warns about a controlled value $name: $warns', ({ overrides, warns }) => {
    setup({ controlled: true, hasValueChangeHandler: false, ...overrides })
    expect(messages().some((message) => message.includes('without `onValueChange`'))).toBe(warns)
  })

  it('warns nothing after dispose', () => {
    const group = setup({ label: false })
    group.controller.dispose()
    vi.advanceTimersByTime(0)
    expect(warnSpy).not.toHaveBeenCalled()
  })
})

describe('SegmentGroupController: dispose', () => {
  it('disconnects the observer and clears the resizing frame, and can mount again', () => {
    const group = setup()
    group.item('week').box.width = 80
    resize()
    expect(group.controller.getSnapshot().resizing).toBe(true)
    group.controller.dispose()
    expect(resizeCallbacks).toHaveLength(0)
    expect(group.controller.getSnapshot().resizing).toBe(false)
    const { version } = group.controller.getSnapshot()
    vi.advanceTimersToNextFrame()
    expect(group.controller.getSnapshot().version).toBe(version)
    group.controller.mount(group.root)
    group.set('month')
    expect(group.controller.getSnapshot()).toMatchObject({
      geometry: { left: 123 },
      activationDirection: 'right',
    })
  })
})

describe('segmentGroupIndicatorPrehydrationScript', () => {
  it('places the Indicator on its own group checked Item before hydration', () => {
    const group = setup({ value: 'month' })
    group.indicatorElement.setAttribute('hidden', '')
    const nested = document.createElement('div')
    nested.setAttribute('role', 'radiogroup')
    const other = document.createElement('span')
    other.setAttribute('role', 'radio')
    other.setAttribute('data-checked', '')
    nested.append(other)
    group.root.prepend(nested)
    const script = document.createElement('script')
    group.indicatorElement.after(script)
    run(segmentGroupIndicatorPrehydrationScript, script)
    const style = group.indicatorElement.style
    expect(style.getPropertyValue('--active-segment-width')).toBe('72px')
    expect(style.getPropertyValue('--active-segment-left')).toBe('123px')
    expect(style.getPropertyValue('--active-segment-height')).toBe('30px')
    expect(style.getPropertyValue('--active-tab-width')).toBe('')
    expect(group.indicatorElement.hasAttribute('hidden')).toBe(false)
  })

  it('differs from the Tabs script only in the root, the checked Item and the names', () => {
    const normalized = segmentGroupIndicatorPrehydrationScript
      .replace('[role="radiogroup"]', '[role="tablist"]')
      .replace(/Array\.prototype\.find\.call\([^;]*\}\)/, 'e.querySelector("[data-active]")')
      .replace('"data-checked"', '"data-active"')
      .replace('--active-segment-', '--active-tab-')
    expect(normalized.replace(/;$/, '')).toBe(tabsIndicatorPrehydrationScript.replace(/;$/, ''))
  })
})
