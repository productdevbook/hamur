// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSplitterPanelCollapsed, resolveSplitterPanelConstraints } from '@hamur/ui-core'
import type {
  SplitterChangeEventDetails,
  SplitterPanelInput,
  SplitterSize,
  SplitterValue,
} from '@hamur/ui-core'
import {
  SplitterController,
  getSplitterPanelProps,
  getSplitterRootProps,
  getSplitterSeparatorProps,
} from '../src'
import type { SplitterControllerParams, SplitterSeparatorInput } from '../src/splitter'

/**
 * The DOM glue of Splitter without a framework. jsdom has no layout, so each Panel reports the
 * width its size takes of a shared space the test sets (a px `defaultSize` while pending takes its
 * own width), and a stubbed `ResizeObserver` lets the test resize the Root. A small adapter holds
 * the value, applies the separators' props, and calls `sync()` after each change as a render
 * would. The neutral suite covers the same paths in Chromium through every adapter.
 */

const controllers: SplitterController[] = []
let observers: Array<() => void> = []

afterEach(() => {
  controllers.splice(0).forEach((controller) => controller.dispose())
  observers = []
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

interface Options {
  panels?: Array<Partial<SplitterPanelInput> | string>
  separators?: Array<Partial<SplitterSeparatorInput>>
  value?: SplitterValue
  defaultValue?: SplitterValue
  controlled?: boolean
  cancel?: boolean
  width?: number
  rtl?: boolean
  vertical?: boolean
  disabled?: boolean
  step?: SplitterSize
  largeStep?: SplitterSize
  measure?: boolean
  defer?: boolean
}

function pointer(
  type: string,
  clientX: number,
  init: { button?: number; pointerId?: number } = {},
) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX,
    clientY: clientX,
    button: init.button ?? 0,
  })
  Object.defineProperty(event, 'pointerId', { value: init.pointerId ?? 1 })
  return event
}

function setup(options: Options = {}) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        observers.push(callback)
      }
      observe() {}
      disconnect() {}
    },
  )
  const inputs: SplitterPanelInput[] = (options.panels ?? ['a', 'b']).map((panel, index) =>
    typeof panel === 'string' ? { key: panel } : { key: String.fromCharCode(97 + index), ...panel },
  )
  const state = {
    panels: inputs,
    width: options.width ?? 1000,
    value: (options.value ?? options.defaultValue ?? {}) as SplitterValue,
    dragging: null as HTMLElement | null,
    measured: false,
    shown: options.measure !== false,
    deferred: null as SplitterValue | null,
    separators: inputs
      .slice(1)
      .map((_, index) => ({
        primaryPanel: 'before',
        disabled: false,
        ...options.separators?.[index],
      }))
      .filter(Boolean) as SplitterSeparatorInput[],
    disabled: options.disabled ?? false,
    orientation: (options.vertical ? 'vertical' : 'horizontal') as 'horizontal' | 'vertical',
  }
  const onValueChange = vi.fn((_value: SplitterValue, details: SplitterChangeEventDetails) => {
    if (options.cancel) {
      details.cancel()
    }
  })
  const onValueCommitted = vi.fn()
  const initialize = vi.fn()

  const root = document.createElement('div')
  document.body.append(root)
  let panelElements: HTMLElement[] = []
  let separatorElements: HTMLElement[] = []

  const params = (): SplitterControllerParams => ({
    value: state.value,
    defaultValue: options.defaultValue,
    panels: state.panels,
    separators: state.separators,
    orientation: state.orientation,
    rtl: options.rtl ?? false,
    disabled: state.disabled,
    step: options.step ?? 1,
    largeStep: options.largeStep ?? 10,
    change(next, details) {
      onValueChange(next, details)
      if (!details.isCanceled && !options.controlled) {
        update(next)
      }
    },
    commit: onValueCommitted,
    initialize(next) {
      initialize(next)
      if (!options.controlled) {
        update(next)
      }
    },
    setDragging(separator) {
      state.dragging = separator
    },
    setMeasured(measured) {
      state.measured = measured
    },
  })
  const controller = new SplitterController(params)
  controllers.push(controller)

  const fixed = (key: string) =>
    parseFloat(String(inputs.find((input) => input.key === key)!.defaultSize))

  function build() {
    root.replaceChildren()
    panelElements = state.panels.map((panel) => {
      const element = document.createElement('div')
      element.dataset.key = panel.key
      const button = document.createElement('button')
      element.append(button)
      element.getBoundingClientRect = () => {
        if (!state.shown) {
          return { width: 0, height: 0 } as DOMRect
        }
        const pending = controller.getPendingKeys()
        const flexible = state.panels.filter((p) => !pending.includes(p.key))
        const grow = flexible.reduce((sum, p) => sum + (state.value[p.key] ?? 0), 0)
        const free = state.width - pending.reduce((sum, key) => sum + fixed(key), 0)
        const size = pending.includes(panel.key)
          ? fixed(panel.key)
          : grow > 0
            ? ((state.value[panel.key] ?? 0) / grow) * free
            : 0
        return { width: size, height: size } as DOMRect
      }
      return element
    })
    separatorElements = state.separators.map(() => document.createElement('div'))
    panelElements.forEach((element, index) => {
      if (index > 0) {
        root.append(separatorElements[index - 1])
      }
      root.append(element)
    })
  }

  function update(next: SplitterValue) {
    if (options.defer) {
      state.deferred = next
      return
    }
    state.value = next
    render()
  }

  let rendering = false
  let again = false
  function render() {
    if (rendering) {
      again = true
      return
    }
    rendering = true
    do {
      again = false
      controller.sync()
      applySeparatorProps()
    } while (again)
    rendering = false
  }

  function applySeparatorProps() {
    separatorElements.forEach((element) => {
      const props = getSplitterSeparatorProps({
        orientation: state.orientation,
        values: controller.getSeparatorValues(element),
        step: options.step ?? 1,
        panelId: undefined,
        named: true,
      })
      for (const name of ['tabIndex', 'aria-valuenow', 'aria-valuemin', 'aria-valuemax']) {
        const attribute = name === 'tabIndex' ? 'tabindex' : name
        if (props[name] == null) {
          element.removeAttribute(attribute)
        } else {
          element.setAttribute(attribute, String(props[name]))
        }
      }
    })
  }

  build()
  controller.setRootElement(root)
  controller.setPanelElements(panelElements)
  controller.setSeparatorElements(separatorElements)
  controller.connect()
  render()
  if (state.shown) {
    observers.forEach((callback) => callback())
  }

  function resize(width: number) {
    state.width = width
    state.shown = true
    observers.forEach((callback) => callback())
  }

  return {
    root,
    controller,
    state,
    onValueChange,
    onValueCommitted,
    initialize,
    resize,
    render,
    separator: (index = 0) => separatorElements[index],
    panel: (index: number) => panelElements[index],
    setPanels(next: string[]) {
      state.panels = next.map((key) => inputs.find((panel) => panel.key === key) ?? { key })
      state.separators = state.panels
        .slice(1)
        .map(() => ({ primaryPanel: 'before', disabled: false }))
      build()
      controller.setPanelElements(panelElements)
      controller.setSeparatorElements(separatorElements)
      render()
    },
    flush() {
      state.value = state.deferred ?? state.value
      state.deferred = null
      render()
    },
    setValue(next: SplitterValue) {
      state.value = next
      render()
    },
    key(name: string, init: KeyboardEventInit = {}, index = 0) {
      const event = new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
        ...init,
      })
      separatorElements[index].dispatchEvent(event)
      return event
    },
  }
}

const values = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.map(([value]) =>
    Object.fromEntries(
      Object.entries(value as SplitterValue).map(([k, v]) => [k, Math.round(v * 100) / 100]),
    ),
  )
const reasons = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.map((call) => (call[1] as SplitterChangeEventDetails).reason)

describe('SplitterController', () => {
  describe('initial layout', () => {
    it('sets the first layout without onValueChange', () => {
      const splitter = setup({ panels: ['a', { key: 'b', defaultSize: 40 }, 'c'] })
      expect(splitter.initialize).toHaveBeenCalledTimes(1)
      expect(splitter.state.value).toEqual({ a: 30, b: 40, c: 30 })
      expect(splitter.onValueChange).not.toHaveBeenCalled()
    })

    it('does not initialize a complete, valid defaultValue', () => {
      const splitter = setup({ defaultValue: { a: 30, b: 70 } })
      expect(splitter.initialize).not.toHaveBeenCalled()
      expect(splitter.onValueChange).not.toHaveBeenCalled()
      expect(splitter.separator().getAttribute('aria-valuenow')).toBe('30')
    })
  })

  describe('keyboard', () => {
    it('moves by step and commits each press with the Separator as trigger', () => {
      const splitter = setup()
      const event = splitter.key('ArrowRight')
      expect(event.defaultPrevented).toBe(true)
      splitter.key('ArrowRight', { shiftKey: true })
      expect(values(splitter.onValueChange)).toEqual([
        { a: 51, b: 49 },
        { a: 61, b: 39 },
      ])
      expect(values(splitter.onValueCommitted)).toEqual(values(splitter.onValueChange))
      expect(reasons(splitter.onValueCommitted)).toEqual(['keyboard', 'keyboard'])
      expect(splitter.onValueChange.mock.calls[0][1].trigger).toBe(splitter.separator())
    })

    it('moves by a step and a largeStep with a unit, of the measured space', () => {
      const splitter = setup({ step: '20px', largeStep: '100px', width: 500 })
      splitter.key('ArrowRight')
      splitter.key('ArrowRight', { shiftKey: true })
      expect(values(splitter.onValueChange)).toEqual([
        { a: 54, b: 46 },
        { a: 74, b: 26 },
      ])
      expect(splitter.separator().getAttribute('aria-valuenow')).toBe('74')
    })

    it('moves by 1 and 10 percent for a step with a unit before a measurement', () => {
      const splitter = setup({
        defaultValue: { a: 50, b: 50 },
        step: '20px',
        largeStep: '100px',
        measure: false,
      })
      splitter.key('ArrowRight')
      splitter.key('ArrowRight', { shiftKey: true })
      expect(values(splitter.onValueChange)).toEqual([
        { a: 51, b: 49 },
        { a: 61, b: 39 },
      ])
    })

    it('gives the sizes of a change in px in its details', () => {
      const splitter = setup({ width: 800 })
      splitter.key('ArrowRight')
      const changed = splitter.onValueChange.mock.calls[0][1]
      const committed = splitter.onValueCommitted.mock.calls[0][1] as SplitterChangeEventDetails
      expect(changed.getSizeInPixels('a')).toBeCloseTo(408)
      expect(committed.getSizeInPixels('b')).toBeCloseTo(392)
      expect(changed.getSizeInPixels('c')).toBe(null)
      splitter.resize(400)
      expect(changed.getSizeInPixels('a')).toBeCloseTo(408)
    })

    it('gives no size in px before a measurement', () => {
      const splitter = setup({ defaultValue: { a: 50, b: 50 }, measure: false })
      splitter.key('ArrowRight')
      expect(splitter.onValueCommitted.mock.calls[0][1].getSizeInPixels('a')).toBe(null)
    })

    it('moves the line left on ArrowLeft in RTL, which grows the panel before it', () => {
      const splitter = setup({ rtl: true })
      splitter.key('ArrowLeft')
      expect(values(splitter.onValueChange)).toEqual([{ a: 51, b: 49 }])
    })

    it('ignores off-axis arrows and keys with modifiers, without preventing them', () => {
      const splitter = setup()
      expect(splitter.key('ArrowUp').defaultPrevented).toBe(false)
      expect(splitter.key('ArrowRight', { ctrlKey: true }).defaultPrevented).toBe(false)
      expect(splitter.onValueChange).not.toHaveBeenCalled()
    })

    it('does not report or commit a press at the end of the range', () => {
      const splitter = setup({ panels: [{ key: 'a', maxSize: 50 }, 'b'] })
      splitter.key('ArrowRight')
      expect(splitter.onValueChange).not.toHaveBeenCalled()
      expect(splitter.onValueCommitted).not.toHaveBeenCalled()
    })

    it('collapses with Enter and restores the size before collapsing', () => {
      const splitter = setup({
        panels: [{ key: 'a', collapsible: true, minSize: 20 }, 'b'],
        defaultValue: { a: 35, b: 65 },
      })
      splitter.key('Enter')
      splitter.key('Enter')
      expect(values(splitter.onValueChange)).toEqual([
        { a: 0, b: 100 },
        { a: 35, b: 65 },
      ])
    })

    it('restores a panel collapsed at start to its defaultSize', () => {
      const splitter = setup({
        panels: [{ key: 'a', collapsible: true, minSize: 20, defaultSize: 30 }, 'b'],
        defaultValue: { a: 0, b: 100 },
      })
      splitter.key('Enter')
      expect(values(splitter.onValueChange)).toEqual([{ a: 30, b: 70 }])
    })

    it('handles no keys while the Root or the Separator is disabled', () => {
      const root = setup({ disabled: true })
      expect(root.separator().hasAttribute('tabindex')).toBe(false)
      root.key('ArrowRight')
      expect(root.onValueChange).not.toHaveBeenCalled()
      const own = setup({ separators: [{ disabled: true }] })
      expect(own.separator().hasAttribute('aria-valuenow')).toBe(false)
      own.key('ArrowRight')
      expect(own.onValueChange).not.toHaveBeenCalled()
    })

    it('computes each press from the controlled value the app keeps', () => {
      const splitter = setup({ value: { a: 30, b: 70 }, controlled: true })
      splitter.key('ArrowRight')
      splitter.key('ArrowRight')
      expect(values(splitter.onValueChange)).toEqual([
        { a: 31, b: 69 },
        { a: 31, b: 69 },
      ])
      expect(splitter.state.value).toEqual({ a: 30, b: 70 })
    })

    it('does not commit a change onValueChange cancels', () => {
      const splitter = setup({ cancel: true, defaultValue: { a: 50, b: 50 } })
      splitter.key('ArrowRight')
      expect(splitter.onValueChange).toHaveBeenCalledTimes(1)
      expect(splitter.onValueCommitted).not.toHaveBeenCalled()
      expect(splitter.state.value).toEqual({ a: 50, b: 50 })
    })
  })

  describe('pointer', () => {
    it('releases capture without committing on dispose', () => {
      const splitter = setup()
      const separator = splitter.separator()
      separator.setPointerCapture = vi.fn()
      separator.hasPointerCapture = () => true
      separator.releasePointerCapture = vi.fn()
      separator.dispatchEvent(pointer('pointerdown', 500))
      separator.dispatchEvent(pointer('pointermove', 600))
      splitter.controller.dispose()
      expect(separator.releasePointerCapture).toHaveBeenCalledWith(1)
      expect(splitter.onValueCommitted).not.toHaveBeenCalled()
    })

    it('focuses the Separator without a focus ring and captures the pointer on press', () => {
      const splitter = setup()
      const separator = splitter.separator()
      const focus = vi.spyOn(separator, 'focus')
      separator.setPointerCapture = vi.fn()
      const event = pointer('pointerdown', 500)
      separator.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
      expect(focus).toHaveBeenCalledWith({ preventScroll: true, focusVisible: false })
      expect(separator.setPointerCapture).toHaveBeenCalledWith(1)
      expect(splitter.state.dragging).toBe(separator)
    })

    it('moves from the layout at press and commits once on release', () => {
      const splitter = setup()
      const separator = splitter.separator()
      separator.dispatchEvent(pointer('pointerdown', 500))
      separator.dispatchEvent(pointer('pointermove', 600))
      separator.dispatchEvent(pointer('pointermove', 650))
      expect(values(splitter.onValueChange)).toEqual([
        { a: 60, b: 40 },
        { a: 65, b: 35 },
      ])
      expect(reasons(splitter.onValueChange)).toEqual(['drag', 'drag'])
      expect(splitter.onValueCommitted).not.toHaveBeenCalled()
      separator.dispatchEvent(pointer('pointerup', 650))
      expect(values(splitter.onValueCommitted)).toEqual([{ a: 65, b: 35 }])
      expect(reasons(splitter.onValueCommitted)).toEqual(['drag'])
      expect(splitter.state.dragging).toBe(null)
    })

    it('flips the offset for a horizontal Root in RTL', () => {
      const splitter = setup({ rtl: true })
      splitter.separator().dispatchEvent(pointer('pointerdown', 500))
      splitter.separator().dispatchEvent(pointer('pointermove', 400))
      expect(values(splitter.onValueChange)).toEqual([{ a: 60, b: 40 }])
    })

    it('moves on the vertical axis in a vertical Root', () => {
      const splitter = setup({ vertical: true })
      splitter.separator().dispatchEvent(pointer('pointerdown', 500))
      splitter.separator().dispatchEvent(pointer('pointermove', 550))
      expect(values(splitter.onValueChange)).toEqual([{ a: 55, b: 45 }])
    })

    it('collapses past the threshold and expands back within one drag', () => {
      const splitter = setup({ panels: [{ key: 'a', minSize: 20, collapsible: true }, 'b'] })
      const separator = splitter.separator()
      separator.dispatchEvent(pointer('pointerdown', 500))
      separator.dispatchEvent(pointer('pointermove', 250))
      separator.dispatchEvent(pointer('pointermove', 50))
      separator.dispatchEvent(pointer('pointermove', 150))
      expect(values(splitter.onValueChange)).toEqual([
        { a: 25, b: 75 },
        { a: 0, b: 100 },
        { a: 20, b: 80 },
      ])
    })

    it.each([
      {
        name: 'pointercancel',
        end: (el: HTMLElement) => el.dispatchEvent(pointer('pointercancel', 0)),
      },
      {
        name: 'lostpointercapture',
        end: (el: HTMLElement) => el.dispatchEvent(pointer('lostpointercapture', 0)),
      },
      { name: 'a window blur', end: () => window.dispatchEvent(new Event('blur')) },
    ])('ends the drag and commits on $name', ({ end }) => {
      const splitter = setup()
      const separator = splitter.separator()
      separator.dispatchEvent(pointer('pointerdown', 500))
      separator.dispatchEvent(pointer('pointermove', 600))
      end(separator)
      expect(splitter.state.dragging).toBe(null)
      expect(values(splitter.onValueCommitted)).toEqual([{ a: 60, b: 40 }])
      separator.dispatchEvent(pointer('pointermove', 700))
      expect(splitter.onValueChange).toHaveBeenCalledTimes(1)
    })

    it('ignores moves of another pointer and a secondary button press', () => {
      const splitter = setup()
      const separator = splitter.separator()
      separator.dispatchEvent(pointer('pointerdown', 500, { button: 2 }))
      separator.dispatchEvent(pointer('pointermove', 600))
      expect(splitter.state.dragging).toBe(null)
      separator.dispatchEvent(pointer('pointerdown', 500))
      separator.dispatchEvent(pointer('pointermove', 600, { pointerId: 2 }))
      expect(splitter.onValueChange).not.toHaveBeenCalled()
    })

    it('does not commit a press without a move', () => {
      const splitter = setup()
      splitter.separator().dispatchEvent(pointer('pointerdown', 500))
      splitter.separator().dispatchEvent(pointer('pointerup', 500))
      expect(splitter.onValueCommitted).not.toHaveBeenCalled()
    })

    it('keeps the layout of a canceled move and goes on from the press', () => {
      const splitter = setup({ cancel: true, defaultValue: { a: 50, b: 50 } })
      const separator = splitter.separator()
      separator.dispatchEvent(pointer('pointerdown', 500))
      separator.dispatchEvent(pointer('pointermove', 600))
      separator.dispatchEvent(pointer('pointerup', 600))
      expect(splitter.state.value).toEqual({ a: 50, b: 50 })
      expect(splitter.onValueCommitted).not.toHaveBeenCalled()
    })

    it('collapses and restores on double-click with reason pointer', () => {
      const splitter = setup({
        panels: [{ key: 'a', collapsible: true, minSize: 20 }, 'b'],
        defaultValue: { a: 40, b: 60 },
      })
      splitter.separator().dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
      splitter.separator().dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
      expect(values(splitter.onValueCommitted)).toEqual([
        { a: 0, b: 100 },
        { a: 40, b: 60 },
      ])
      expect(reasons(splitter.onValueCommitted)).toEqual(['pointer', 'pointer'])
    })

    it('does nothing on double-click for a panel that is not collapsible', () => {
      const splitter = setup()
      splitter.separator().dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
      expect(splitter.onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('container size', () => {
    it('reports a px minSize at the first measurement with reason container-resize, uncommitted', () => {
      const splitter = setup({
        panels: [{ key: 'a', minSize: '200px' }, 'b'],
        defaultValue: { a: 10, b: 90 },
        measure: false,
      })
      expect(splitter.onValueChange).not.toHaveBeenCalled()
      splitter.resize(1000)
      expect(values(splitter.onValueChange)).toEqual([{ a: 20, b: 80 }])
      expect(reasons(splitter.onValueChange)).toEqual(['container-resize'])
      expect(splitter.onValueCommitted).not.toHaveBeenCalled()
      expect(splitter.state.measured).toBe(true)
    })

    it('reports a px minSize already measured at the first sync with reason container-resize', () => {
      const splitter = setup({
        panels: [{ key: 'a', minSize: '200px' }, 'b'],
        defaultValue: { a: 10, b: 90 },
      })
      expect(splitter.initialize).not.toHaveBeenCalled()
      expect(values(splitter.onValueChange)).toEqual([{ a: 20, b: 80 }])
      expect(reasons(splitter.onValueChange)).toEqual(['container-resize'])
      expect(splitter.onValueCommitted).not.toHaveBeenCalled()
    })

    it('does not report again while the adapter has not rendered the reported value', () => {
      const splitter = setup({
        panels: [{ key: 'a', minSize: '200px' }, 'b'],
        defaultValue: { a: 10, b: 90 },
        defer: true,
      })
      expect(values(splitter.onValueChange)).toEqual([{ a: 20, b: 80 }])
      splitter.render()
      splitter.render()
      expect(splitter.onValueChange).toHaveBeenCalledTimes(1)
      splitter.flush()
      expect(splitter.state.value).toEqual({ a: 20, b: 80 })
      expect(splitter.onValueChange).toHaveBeenCalledTimes(1)
    })

    it('keeps a px minimum on shrink and restores the requested layout on grow', () => {
      const splitter = setup({
        panels: [{ key: 'a', minSize: '200px' }, 'b'],
        defaultValue: { a: 25, b: 75 },
      })
      splitter.resize(500)
      splitter.resize(1000)
      expect(values(splitter.onValueChange)).toEqual([
        { a: 40, b: 60 },
        { a: 25, b: 75 },
      ])
      expect(reasons(splitter.onValueChange)).toEqual(['container-resize', 'container-resize'])
    })

    it('keeps a preserve-pixel-size panel at its px size', () => {
      const splitter = setup({
        panels: [{ key: 'a', resizeBehavior: 'preserve-pixel-size' }, 'b'],
        defaultValue: { a: 20, b: 80 },
      })
      splitter.resize(2000)
      expect(values(splitter.onValueChange)).toEqual([{ a: 10, b: 90 }])
    })

    it('resolves a pending px defaultSize at the first measurement', () => {
      const splitter = setup({
        panels: [{ key: 'a', defaultSize: '250px' }, 'b'],
        measure: false,
      })
      expect(splitter.controller.getPendingKeys()).toEqual(['a'])
      expect(splitter.state.value).toEqual({ a: 50, b: 50 })
      splitter.resize(1000)
      expect(splitter.controller.getPendingKeys()).toEqual([])
      expect(values(splitter.onValueChange)).toEqual([{ a: 25, b: 75 }])
      expect(reasons(splitter.onValueChange)).toEqual(['container-resize'])
    })

    it('takes a new controlled value as the requested layout', () => {
      const splitter = setup({
        panels: [{ key: 'a', minSize: '200px' }, 'b'],
        value: { a: 30, b: 70 },
        controlled: true,
      })
      splitter.setValue({ a: 45, b: 55 })
      splitter.resize(1000)
      expect(splitter.onValueChange).not.toHaveBeenCalled()
      splitter.resize(400)
      expect(values(splitter.onValueChange)).toEqual([{ a: 50, b: 50 }])
    })
  })

  describe('panel set changes', () => {
    it('reports a removed panel with reason missing and gives it back with reason initial', () => {
      const splitter = setup({
        panels: ['a', 'b', 'c'],
        defaultValue: { a: 20, b: 50, c: 30 },
      })
      splitter.setPanels(['a', 'c'])
      expect(splitter.state.value).toEqual({ a: 70, c: 30 })
      splitter.setPanels(['a', 'b', 'c'])
      expect(splitter.state.value.b).toBe(50)
      expect(reasons(splitter.onValueChange)).toEqual(['missing', 'initial'])
      expect(splitter.onValueCommitted).not.toHaveBeenCalled()
    })
  })

  describe('actionsRef', () => {
    it('resizes to a size with a unit, collapses, expands and resets, each committed', () => {
      const splitter = setup({
        panels: [{ key: 'a', collapsible: true, minSize: 10 }, 'b'],
        defaultValue: { a: 40, b: 60 },
      })
      splitter.controller.resize('a', '250px')
      splitter.controller.collapse('a')
      splitter.controller.collapse('a')
      splitter.controller.expand('a')
      splitter.controller.reset()
      expect(values(splitter.onValueCommitted)).toEqual([
        { a: 25, b: 75 },
        { a: 0, b: 100 },
        { a: 25, b: 75 },
        { a: 40, b: 60 },
      ])
      expect(new Set(reasons(splitter.onValueCommitted))).toEqual(new Set(['imperative-action']))
    })

    it('works while the Root is disabled and ignores unknown panels', () => {
      const splitter = setup({ disabled: true })
      splitter.controller.resize('a', 30)
      splitter.controller.resize('z', 30)
      splitter.controller.resize('a', 'wide')
      expect(values(splitter.onValueChange)).toEqual([{ a: 30, b: 70 }])
    })
  })

  describe('separators', () => {
    it('finds the panels around a Separator from the DOM order', () => {
      const splitter = setup({ panels: ['a', 'b', 'c'] })
      expect(splitter.controller.getSeparatorIndex(splitter.separator(0))).toBe(0)
      expect(splitter.controller.getSeparatorIndex(splitter.separator(1))).toBe(1)
      const stray = document.createElement('div')
      splitter.root.prepend(stray)
      expect(splitter.controller.getSeparatorIndex(stray)).toBe(-1)
    })

    it('reports the primary panel after it with primaryPanel "after"', () => {
      const splitter = setup({
        separators: [{ primaryPanel: 'after' }],
        defaultValue: { a: 30, b: 70 },
      })
      expect(splitter.controller.getSeparatorValues(splitter.separator())).toMatchObject({
        panel: 1,
        size: 70,
      })
      splitter.key('PageUp')
      expect(values(splitter.onValueChange)).toEqual([{ a: 20, b: 80 }])
    })

    it('leaves the outer Root alone when a nested Separator handles a key', () => {
      const outer = setup()
      const inner = setup()
      outer.panel(0).append(inner.root)
      inner.key('ArrowRight')
      expect(inner.onValueChange).toHaveBeenCalledTimes(1)
      expect(outer.onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('development warnings', () => {
    it('warns once when a widget Separator has no name', () => {
      vi.useFakeTimers()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const splitter = setup()
      splitter.controller.checkSeparatorNames()
      vi.runAllTimers()
      expect(warn).toHaveBeenCalledTimes(1)
      expect(String(warn.mock.calls[0][0])).toContain('Separator has no accessible name')
    })

    it('does not warn for a named Separator', () => {
      vi.useFakeTimers()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const splitter = setup()
      splitter.separator().setAttribute('aria-labelledby', 'x')
      splitter.controller.checkSeparatorNames()
      vi.runAllTimers()
      expect(warn).not.toHaveBeenCalled()
    })

    it('warns when Panels and Separators do not alternate', () => {
      vi.useFakeTimers()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const splitter = setup()
      splitter.root.append(splitter.separator())
      splitter.controller.checkOrder()
      vi.runAllTimers()
      expect(String(warn.mock.calls[0]?.[0])).toContain('not in order')
    })

    it('warns when the value does not sum to 100', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const splitter = setup()
      splitter.controller.checkValue({ a: 30, b: 30 })
      expect(String(warn.mock.calls[0]?.[0])).toContain('do not sum to 100')
    })
  })

  it('stops listening after dispose', () => {
    const splitter = setup()
    splitter.controller.dispose()
    splitter.key('ArrowRight')
    expect(splitter.onValueChange).not.toHaveBeenCalled()
  })
})

describe('props', () => {
  it('renders the Root as a flex container', () => {
    expect(getSplitterRootProps({ orientation: 'vertical', dragging: false }).style).toMatchObject({
      display: 'flex',
      flexDirection: 'column',
    })
  })

  it('makes a Panel at size 0 inert, and one on a rail not', () => {
    const panel = { key: 'a', collapsible: true, minSize: 20, collapsedSize: '48px' }
    const base = { id: 'p', orientation: 'horizontal' as const, panel, pending: false }
    const collapsed = isSplitterPanelCollapsed(0, resolveSplitterPanelConstraints(panel, null))
    expect(getSplitterPanelProps({ ...base, size: 0, collapsed }).inert).toBe(true)
    expect(getSplitterPanelProps({ ...base, size: 4.8, collapsed: true }).inert).toBe(undefined)
    expect(getSplitterPanelProps({ ...base, size: 4.8, collapsed: true }).style).toMatchObject({
      flex: '4.8 1 0px',
      minWidth: '48px',
    })
  })

  it('renders a static Separator without values', () => {
    expect(
      getSplitterSeparatorProps({
        orientation: 'horizontal',
        values: null,
        step: 1,
        panelId: 'p',
        named: false,
      }),
    ).toEqual({ role: 'separator', 'aria-orientation': 'vertical', style: { touchAction: 'none' } })
  })

  it('renders a widget Separator with rounded values, the value text and the panel’s name', () => {
    const separatorValues = {
      panel: 0,
      size: 33.345,
      min: 4.5,
      max: 80.25,
      atMin: false,
      atMax: false,
    }
    const props = getSplitterSeparatorProps({
      orientation: 'vertical',
      values: separatorValues,
      step: 0.5,
      locale: 'en-US',
      panelId: 'p',
      named: false,
      panelLabel: { labelledBy: 'heading', label: 'Files' },
    })
    expect(props).toMatchObject({
      role: 'separator',
      'aria-orientation': 'horizontal',
      tabIndex: 0,
      'aria-valuenow': 33.3,
      'aria-valuemin': 4.5,
      'aria-valuemax': 80.3,
      'aria-valuetext': '33%',
      'aria-controls': 'p',
      'aria-labelledby': 'heading',
    })
    expect(props['aria-label']).toBe(undefined)
    const own = getSplitterSeparatorProps({
      orientation: 'horizontal',
      values: separatorValues,
      step: 1,
      panelId: 'p',
      named: true,
      panelLabel: { label: 'Files' },
      getAriaValueText: (formatted, value) => `${formatted} of the width (${value})`,
    })
    expect(own['aria-label']).toBe(undefined)
    expect(own['aria-valuetext']).toBe(
      `${new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 0 }).format(0.33345)} of the width (33.345)`,
    )
  })
})
