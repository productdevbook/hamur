// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  ChangeEventDetails,
  TourOpenChangeReason,
  TourStepChangeEventDetails,
} from '@hamur/ui-core'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import {
  INITIAL_TOUR_VIEW_STATE,
  TourController,
  addTourDescribedBy,
  getTourTargetRoot,
  isTourCompositeTarget,
  isTourEditableTarget,
  measureTourSpotlight,
  readTourAutoRadii,
  removeTourDescribedBy,
  resolveTourInitialFocus,
  resolveTourTarget,
  scrollTourTarget,
} from '../src/tour'
import type { DomTourStep, TourControllerParams, TourViewState } from '../src/tour'

/**
 * The DOM glue of Tour without a framework. A small adapter keeps the uncontrolled step and the
 * view state, and calls `syncSteps()` and `sync()` after every change as an adapter's layout
 * effect does after a commit.
 */

const controllers: TourController[] = []

afterEach(() => {
  controllers.splice(0).forEach((controller) => controller.dispose())
  document.body.innerHTML = ''
  resetWarnings()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function rect(left: number, top: number, width: number, height: number) {
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    width,
    height,
    toJSON() {},
  } as DOMRect
}

interface Options {
  steps?: DomTourStep[]
  step?: string
  controlled?: boolean
  modal?: boolean | 'trap-focus'
  direction?: 'ltr' | 'rtl'
  targetTimeout?: number
  missingTarget?: 'skip' | 'center' | 'close'
  describeTarget?: boolean
  keyboardNavigation?: boolean
  cancelStep?: (id: string, details: TourStepChangeEventDetails) => boolean
}

function setup(options: Options = {}) {
  document.body.insertAdjacentHTML(
    'beforeend',
    '<button id="before">Before</button>' +
      '<div id="a" aria-describedby="note"><button id="a-inner">Inside A</button></div>' +
      '<div id="b">B</div>' +
      '<button id="after">After</button>' +
      '<p id="note">Note</p>' +
      '<div data-base-ui-portal><div id="popup" tabindex="-1"><button id="p1">One</button><button id="p2">Two</button></div></div>',
  )
  const popup = document.getElementById('popup') as HTMLElement
  const steps = options.steps ?? [
    { id: 'one', target: '#a' },
    { id: 'two', target: '#b' },
    { id: 'three', target: null },
  ]
  const insideElements = new Set<Element>()
  const state = {
    open: true,
    step: options.step ?? steps[0]?.id ?? null,
    steps,
    view: { ...INITIAL_TOUR_VIEW_STATE } as TourViewState,
  }
  const onStepChange = vi.fn((id: string, details: TourStepChangeEventDetails) => {
    if (options.cancelStep?.(id, details)) {
      details.cancel()
    }
  })
  const setOpen = vi.fn((open: boolean, _details: ChangeEventDetails<TourOpenChangeReason>) => {
    state.open = open
  })

  const params = (): TourControllerParams => ({
    steps: state.steps,
    open: state.open,
    mounted: true,
    requestedStepId: state.step,
    controlled: options.controlled ?? false,
    defaultStep: undefined,
    targetRoot: document,
    targetTimeout: options.targetTimeout ?? 3000,
    missingTarget: options.missingTarget ?? 'skip',
    spotlightPadding: 8,
    spotlightRadius: 'auto',
    keyboardNavigation: options.keyboardNavigation ?? true,
    describeTarget: options.describeTarget ?? true,
    modal: options.modal ?? true,
    direction: options.direction ?? 'ltr',
    descriptionId: 'desc',
    popupElement: popup,
    positionerElement: popup,
    triggerElement: null,
    insideElements,
    view: state.view,
    setView(changes) {
      state.view = { ...state.view, ...changes }
    },
    setStep(id) {
      state.step = id
    },
    onStepChange,
    setOpen,
  })

  const controller = new TourController(params)
  controllers.push(controller)

  function commit() {
    controller.syncSteps()
    controller.sync()
  }

  function act(fn: () => void = () => {}) {
    fn()
    commit()
  }

  commit()

  return { controller, state, onStepChange, setOpen, popup, insideElements, act, commit }
}

function keydown(target: Element, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

describe('resolveTourTarget', () => {
  it('reads a selector, an element, a virtual element, a ref and a getter', () => {
    document.body.innerHTML = '<div id="x"></div>'
    const element = document.getElementById('x')!
    const virtual = { getBoundingClientRect: () => rect(1, 2, 3, 4) }
    expect(resolveTourTarget('#x', document)).toBe(element)
    expect(resolveTourTarget(element, document)).toBe(element)
    expect(resolveTourTarget(virtual, document)).toBe(virtual)
    expect(resolveTourTarget({ current: element }, document)).toBe(element)
    expect(resolveTourTarget(() => element, document)).toBe(element)
    expect(resolveTourTarget(() => virtual, document)).toBe(virtual)
  })

  it('finds nothing for a missing, invalid or detached target', () => {
    expect(resolveTourTarget('#missing', document)).toBe(null)
    expect(resolveTourTarget('[[', document)).toBe(null)
    expect(resolveTourTarget(document.createElement('div'), document)).toBe(null)
    expect(resolveTourTarget({ current: null }, document)).toBe(null)
    expect(resolveTourTarget(() => null, document)).toBe(null)
  })

  it("resolves a selector in the shadow root that holds the Portal's container", () => {
    const host = document.createElement('div')
    document.body.append(host)
    const shadow = host.attachShadow({ mode: 'open' })
    shadow.innerHTML = '<div id="inner"></div><div id="container"></div>'
    const container = shadow.getElementById('container')
    const root = getTourTargetRoot(container, null)
    expect(root).toBe(shadow)
    expect(resolveTourTarget('#inner', root)).toBe(shadow.getElementById('inner'))
    expect(resolveTourTarget('#inner', document)).toBe(null)
    expect(getTourTargetRoot(undefined, null)).toBe(document)
  })
})

describe('scrollTourTarget', () => {
  it('scrolls to the nearest edge by default, passes options and calls a function instead', () => {
    const element = document.createElement('div')
    document.body.append(element)
    const scroll = vi.fn()
    element.scrollIntoView = scroll
    scrollTourTarget(element, true)
    expect(scroll).toHaveBeenLastCalledWith({ block: 'nearest', inline: 'nearest' })
    scrollTourTarget(element, { block: 'center' })
    expect(scroll).toHaveBeenLastCalledWith({ block: 'center' })
    const custom = vi.fn()
    scrollTourTarget(element, custom)
    expect(custom).toHaveBeenCalledWith(element)
    expect(scroll).toHaveBeenCalledTimes(2)
  })

  it('does not scroll with false or a virtual target', () => {
    const element = document.createElement('div')
    const scroll = vi.fn()
    element.scrollIntoView = scroll
    scrollTourTarget(element, false)
    scrollTourTarget({ getBoundingClientRect: () => rect(0, 0, 1, 1) }, true)
    expect(scroll).not.toHaveBeenCalled()
  })
})

describe('measuring', () => {
  it('reads px and percentage corners', () => {
    const element = document.createElement('div')
    element.style.borderTopLeftRadius = '4px'
    element.style.borderTopRightRadius = '10%'
    element.style.borderBottomRightRadius = '6px 2px'
    document.body.append(element)
    expect(readTourAutoRadii(element, 200)).toEqual({
      topLeft: 4,
      topRight: 20,
      bottomRight: 6,
      bottomLeft: 0,
    })
  })

  it('cuts the padded box with the auto radii plus the padding', () => {
    const element = document.createElement('div')
    element.style.borderRadius = '4px'
    document.body.append(element)
    element.getBoundingClientRect = () => rect(100, 100, 50, 40)
    element.getClientRects = () => [rect(100, 100, 50, 40)] as unknown as DOMRectList
    const { centered, hole } = measureTourSpotlight(element, element, 8, 'auto')
    expect(centered).toBe(false)
    expect(hole).toEqual({
      rect: { x: 92, y: 92, width: 66, height: 56 },
      radii: { topLeft: 12, topRight: 12, bottomRight: 12, bottomLeft: 12 },
    })
  })

  it('centers a step without a target or with a zero-size target', () => {
    const element = document.createElement('div')
    element.style.width = '0'
    document.body.append(element)
    expect(measureTourSpotlight(null, null, 8, 'auto')).toEqual({ centered: true, hole: null })
    expect(measureTourSpotlight(element, element, 8, 'auto')).toEqual({
      centered: true,
      hole: null,
    })
  })

  it('reads radius 0 from a virtual element and has no hole without a spotlight', () => {
    const virtual = { getBoundingClientRect: () => rect(10, 10, 20, 20) }
    expect(measureTourSpotlight(virtual, virtual, 0, 'auto').hole?.radii).toEqual({
      topLeft: 0,
      topRight: 0,
      bottomRight: 0,
      bottomLeft: 0,
    })
    expect(measureTourSpotlight(virtual, null, 0, 'auto')).toEqual({ centered: false, hole: null })
  })
})

describe('aria-describedby', () => {
  it('adds one token beside the others and removes only its own', () => {
    const element = document.createElement('div')
    element.setAttribute('aria-describedby', 'note')
    addTourDescribedBy(element, 'desc')
    expect(element.getAttribute('aria-describedby')).toBe('note desc')
    removeTourDescribedBy(element, 'desc')
    expect(element.getAttribute('aria-describedby')).toBe('note')
  })

  it('counts the token per element', () => {
    const element = document.createElement('div')
    addTourDescribedBy(element, 'desc')
    addTourDescribedBy(element, 'desc')
    removeTourDescribedBy(element, 'desc')
    expect(element.getAttribute('aria-describedby')).toBe('desc')
    removeTourDescribedBy(element, 'desc')
    expect(element.hasAttribute('aria-describedby')).toBe(false)
  })

  it('leaves a token the app wrote itself', () => {
    const element = document.createElement('div')
    element.setAttribute('aria-describedby', 'desc')
    addTourDescribedBy(element, 'desc')
    removeTourDescribedBy(element, 'desc')
    expect(element.getAttribute('aria-describedby')).toBe('desc')
  })
})

describe('key targets', () => {
  it('treats text inputs, textareas, selects and contenteditable as editable', () => {
    document.body.innerHTML =
      '<input id="text"><input id="box" type="checkbox"><textarea id="area"></textarea><div id="ce" contenteditable="true"></div>'
    expect(isTourEditableTarget(document.getElementById('text'))).toBe(true)
    expect(isTourEditableTarget(document.getElementById('area'))).toBe(true)
    expect(isTourEditableTarget(document.getElementById('ce'))).toBe(true)
    expect(isTourEditableTarget(document.getElementById('box'))).toBe(false)
  })

  it('finds a composite role up to the boundary only', () => {
    document.body.innerHTML =
      '<div role="listbox" id="outer"><div id="boundary"><div role="listbox"><span id="option"></span></div><span id="plain"></span></div></div>'
    const boundary = document.getElementById('boundary')
    expect(isTourCompositeTarget(document.getElementById('option'), boundary)).toBe(true)
    expect(isTourCompositeTarget(document.getElementById('plain'), boundary)).toBe(false)
  })
})

describe('resolveTourInitialFocus', () => {
  const popup = document.createElement('div')
  const button = document.createElement('button')
  const info = { step: { id: 'a' }, index: 0 }

  it("focuses the Popup by default, the step's value first, then the Popup's with the step", () => {
    expect(resolveTourInitialFocus(undefined, undefined, 'mouse', info, popup)).toBe(popup)
    const popupFocus = vi.fn(() => button)
    expect(resolveTourInitialFocus(undefined, popupFocus, 'mouse', info, popup)).toBe(button)
    expect(popupFocus).toHaveBeenCalledWith('mouse', info)
    expect(resolveTourInitialFocus({ current: button }, popupFocus, 'mouse', info, popup)).toBe(
      button,
    )
    expect(popupFocus).toHaveBeenCalledTimes(1)
  })

  it('does not move focus for false and falls back to the Popup for null', () => {
    expect(resolveTourInitialFocus(false, undefined, '', info, popup)).toBe(false)
    expect(resolveTourInitialFocus(() => null, undefined, '', info, popup)).toBe(popup)
    expect(resolveTourInitialFocus({ current: null }, undefined, '', info, popup)).toBe(popup)
  })
})

describe('TourController', () => {
  it('shows the first step at once with its target in the inside set and the token', () => {
    const { state, insideElements } = setup()
    const a = document.getElementById('a')!
    expect(state.view.shownStepId).toBe('one')
    expect(state.view.resolving).toBe(false)
    expect(state.view.target).toBe(a)
    expect(state.view.direction).toBe(undefined)
    expect(insideElements.has(a)).toBe(true)
    expect(a.getAttribute('aria-describedby')).toBe('note desc')
  })

  it('moves next and previous with onStepChange and the direction', () => {
    const { controller, state, onStepChange, act } = setup()
    act(() => controller.next('next-press'))
    expect(onStepChange).toHaveBeenLastCalledWith(
      'two',
      expect.objectContaining({ reason: 'next-press', index: 1, count: 3 }),
    )
    expect(state.view.shownStepId).toBe('two')
    expect(state.view.direction).toBe('next')
    expect(document.getElementById('a')!.getAttribute('aria-describedby')).toBe('note')
    expect(document.getElementById('b')!.getAttribute('aria-describedby')).toBe('desc')
    act(() => controller.previous('previous-press'))
    expect(state.view.shownStepId).toBe('one')
    expect(state.view.direction).toBe('previous')
  })

  it('keeps the step when onStepChange is canceled', () => {
    const { controller, state, act } = setup({ cancelStep: () => true })
    act(() => controller.next('next-press'))
    expect(state.view.shownStepId).toBe('one')
  })

  it('does nothing on Previous at the first step and closes with complete after the last', () => {
    const { controller, state, onStepChange, setOpen, act } = setup({ step: 'three' })
    act(() => controller.next('next-press'))
    expect(setOpen).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'complete' }))
    expect(onStepChange).not.toHaveBeenCalled()
    state.open = true
    act(() => controller.goTo('one', 'imperative-action'))
    act(() => controller.previous('previous-press'))
    expect(onStepChange).toHaveBeenCalledTimes(1)
  })

  it('starts an opening at the requested step with the reason before the open', () => {
    const { controller, state, onStepChange } = setup({ step: 'three' })
    controller.prepareOpen('two', 'trigger-press')
    expect(onStepChange).toHaveBeenCalledWith(
      'two',
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    expect(state.step).toBe('two')
    controller.prepareOpen(undefined, 'imperative-action')
    expect(state.step).toBe('one')
    onStepChange.mockClear()
    controller.prepareOpen('one', 'imperative-action')
    expect(onStepChange).not.toHaveBeenCalled()
  })

  it('keeps showing the current step while the next target resolves, then switches', () => {
    vi.useFakeTimers()
    const { controller, state, act } = setup({
      steps: [
        { id: 'one', target: '#a' },
        { id: 'late', target: '#late' },
      ],
    })
    act(() => controller.next('next-press'))
    expect(state.view.shownStepId).toBe('one')
    expect(state.view.resolving).toBe(true)
    expect(controller.next('next-press')).toBe(false)

    const late = document.createElement('div')
    late.id = 'late'
    document.body.append(late)
    return Promise.resolve().then(() => {
      vi.advanceTimersByTime(20)
      expect(state.view.shownStepId).toBe('late')
      expect(state.view.resolving).toBe(false)
      expect(state.view.target).toBe(late)
    })
  })

  it.each([
    { name: 'skip', missingTarget: 'skip' as const, shown: 'three', closed: false },
    { name: 'center', missingTarget: 'center' as const, shown: 'two', closed: false },
    { name: 'close', missingTarget: 'close' as const, shown: 'one', closed: true },
  ])('applies missingTarget $name at the timeout', ({ missingTarget, shown, closed }) => {
    vi.useFakeTimers()
    const { controller, state, setOpen, onStepChange, act } = setup({
      missingTarget,
      steps: [
        { id: 'one', target: '#a' },
        { id: 'two', target: '#missing' },
        { id: 'three', target: '#b' },
      ],
    })
    act(() => controller.next('next-press'))
    vi.advanceTimersByTime(3000)
    act()
    expect(state.view.shownStepId).toBe(shown)
    if (closed) {
      expect(setOpen).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'target-missing' }),
      )
    }
    if (missingTarget === 'skip') {
      expect(onStepChange).toHaveBeenLastCalledWith(
        'three',
        expect.objectContaining({ reason: 'target-missing' }),
      )
    }
    if (missingTarget === 'center') {
      expect(state.view.centered).toBe(true)
      expect(state.view.target).toBe(null)
    }
  })

  it("prefers a step's targetTimeout and missingTarget over the Root's", () => {
    vi.useFakeTimers()
    const { controller, state, act } = setup({
      steps: [
        { id: 'one', target: '#a' },
        { id: 'two', target: '#missing', targetTimeout: 100, missingTarget: 'center' },
      ],
    })
    act(() => controller.next('next-press'))
    vi.advanceTimersByTime(100)
    expect(state.view.shownStepId).toBe('two')
    expect(state.view.centered).toBe(true)
  })

  it('applies the policy at once with targetTimeout 0', () => {
    const { controller, state, act } = setup({
      targetTimeout: 0,
      missingTarget: 'center',
      steps: [
        { id: 'one', target: '#a' },
        { id: 'two', target: '#missing' },
      ],
    })
    act(() => controller.next('next-press'))
    expect(state.view.resolving).toBe(false)
    expect(state.view.shownStepId).toBe('two')
  })

  it('closes with target-missing when skipping forward past the last step', () => {
    const { controller, setOpen, act } = setup({
      targetTimeout: 0,
      steps: [
        { id: 'one', target: '#a' },
        { id: 'two', target: '#missing' },
      ],
    })
    act(() => controller.next('next-press'))
    expect(setOpen).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: 'target-missing' }),
    )
  })

  it('keeps the shown step when skipping backward past the first', () => {
    const { controller, state, act } = setup({
      targetTimeout: 0,
      step: 'two',
      steps: [
        { id: 'one', target: '#missing' },
        { id: 'two', target: '#b' },
      ],
    })
    expect(state.view.shownStepId).toBe('two')
    act(() => controller.previous('previous-press'))
    expect(state.view.shownStepId).toBe('two')
    expect(state.view.resolving).toBe(false)
    expect(state.step).toBe('two')
  })

  it('centers the missing step when its target-missing skip is canceled', () => {
    const { controller, state, act } = setup({
      targetTimeout: 0,
      cancelStep: (_id, details) => details.reason === 'target-missing',
      steps: [
        { id: 'one', target: '#a' },
        { id: 'two', target: '#missing' },
        { id: 'three', target: '#b' },
      ],
    })
    act(() => controller.next('next-press'))
    expect(state.view.shownStepId).toBe('two')
    expect(state.view.centered).toBe(true)
  })

  it('cuts out a separate spotlight element and none with spotlight false', () => {
    const { controller, state, insideElements, act } = setup({
      steps: [
        { id: 'one', target: '#a', spotlight: '#b' },
        { id: 'two', target: '#a', spotlight: false },
      ],
    })
    const b = document.getElementById('b')!
    expect(state.view.spotlightElement).toBe(b)
    expect(insideElements.has(b)).toBe(true)
    act(() => controller.next('next-press'))
    expect(state.view.spotlightElement).toBe(null)
    expect(insideElements.has(b)).toBe(false)
  })

  it('keeps the token across two steps on one target and removes it on close', () => {
    const { controller, state, act } = setup({
      steps: [
        { id: 'one', target: '#a' },
        { id: 'two', target: '#a' },
      ],
    })
    const a = document.getElementById('a')!
    act(() => controller.next('next-press'))
    expect(a.getAttribute('aria-describedby')).toBe('note desc')
    act(() => {
      state.open = false
    })
    expect(a.getAttribute('aria-describedby')).toBe('note')
  })

  it('writes no token with describeTarget off or for a virtual target', () => {
    const virtual = { getBoundingClientRect: () => rect(0, 0, 10, 10) }
    setup({ describeTarget: false })
    expect(document.getElementById('a')!.getAttribute('aria-describedby')).toBe('note')
    document.body.innerHTML = ''
    const { state } = setup({ steps: [{ id: 'v', target: virtual }] })
    expect(state.view.target).toBe(virtual)
    expect(document.querySelectorAll('[aria-describedby~="desc"]')).toHaveLength(0)
  })

  it('moves to the next remaining step when the shown one is removed, then the previous, and closes when none remains', () => {
    const { state, onStepChange, setOpen, act } = setup()
    act(() => {
      state.steps = [state.steps[1], state.steps[2]]
    })
    expect(onStepChange).toHaveBeenLastCalledWith(
      'two',
      expect.objectContaining({ reason: 'none' }),
    )
    expect(state.view.shownStepId).toBe('two')
    act(() => {
      state.steps = [{ id: 'zero', target: null }, state.steps[0]]
    })
    expect(state.view.shownStepId).toBe('two')
    act(() => {
      state.steps = [state.steps[0]]
    })
    expect(onStepChange).toHaveBeenLastCalledWith(
      'zero',
      expect.objectContaining({ reason: 'none' }),
    )
    expect(state.view.shownStepId).toBe('zero')
    act(() => {
      state.steps = []
    })
    expect(setOpen).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'none' }))
  })

  it('warns once about duplicate ids', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    setup({
      steps: [
        { id: 'one', target: '#a' },
        { id: 'one', target: '#b' },
      ],
    })
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0][0]).toMatch(/^Base UI: .*duplicate.*"one"/)
  })

  describe('keyboard', () => {
    it('moves with the arrows from the Popup and the target, swapped in rtl', () => {
      const { onStepChange, popup, act, controller } = setup()
      act(() => keydown(popup, 'ArrowRight'))
      expect(onStepChange).toHaveBeenLastCalledWith(
        'two',
        expect.objectContaining({ reason: 'keyboard' }),
      )
      act(() => keydown(popup, 'ArrowLeft'))
      expect(onStepChange).toHaveBeenLastCalledWith(
        'one',
        expect.objectContaining({ reason: 'keyboard' }),
      )
      act(() => keydown(document.getElementById('a-inner')!, 'ArrowRight'))
      expect(onStepChange).toHaveBeenCalledTimes(3)
      controller.dispose()
      document.body.innerHTML = ''
      const rtl = setup({ direction: 'rtl' })
      rtl.act(() => keydown(rtl.popup, 'ArrowLeft'))
      expect(rtl.onStepChange).toHaveBeenLastCalledWith('two', expect.anything())
    })

    it('does nothing at the ends and never closes', () => {
      const { onStepChange, setOpen, popup, act } = setup({ step: 'three' })
      act(() => keydown(popup, 'ArrowRight'))
      expect(setOpen).not.toHaveBeenCalled()
      act(() => keydown(popup, 'ArrowLeft'))
      expect(onStepChange).toHaveBeenCalledTimes(1)
      act(() => keydown(popup, 'ArrowLeft'))
      act(() => keydown(popup, 'ArrowLeft'))
      expect(onStepChange).toHaveBeenCalledTimes(2)
    })

    it.each([
      { name: 'an input', html: '<input id="field">' },
      { name: 'a textarea', html: '<textarea id="field"></textarea>' },
      { name: 'a contenteditable', html: '<div id="field" contenteditable="true"></div>' },
      { name: 'a listbox', html: '<div role="listbox"><div id="field" role="option"></div></div>' },
    ])('ignores the arrows in $name inside the target', ({ html }) => {
      const { onStepChange, act } = setup()
      document.getElementById('a')!.insertAdjacentHTML('beforeend', html)
      act(() => keydown(document.getElementById('field')!, 'ArrowRight'))
      expect(onStepChange).not.toHaveBeenCalled()
    })

    it('ignores a prevented or composing event, keyboardNavigation off and keys outside', () => {
      const { onStepChange, popup, act } = setup()
      popup.addEventListener('keydown', (event) => event.preventDefault(), { once: true })
      act(() => keydown(popup, 'ArrowRight'))
      act(() => keydown(popup, 'ArrowRight', { isComposing: true }))
      act(() => keydown(document.getElementById('after')!, 'ArrowRight'))
      expect(onStepChange).not.toHaveBeenCalled()
      document.body.innerHTML = ''
      const off = setup({ keyboardNavigation: false })
      off.act(() => keydown(off.popup, 'ArrowRight'))
      expect(off.onStepChange).not.toHaveBeenCalled()
    })

    it('ignores the arrows while resolving', () => {
      vi.useFakeTimers()
      const { controller, onStepChange, popup, act } = setup({
        steps: [
          { id: 'one', target: '#a' },
          { id: 'two', target: '#late' },
          { id: 'three', target: '#b' },
        ],
      })
      act(() => controller.next('next-press'))
      act(() => keydown(popup, 'ArrowRight'))
      expect(onStepChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('Tab', () => {
    it('cycles the Popup and the target when trapped', () => {
      const { popup } = setup({ modal: 'trap-focus' })
      const p2 = document.getElementById('p2')!
      const inner = document.getElementById('a-inner')!
      p2.focus()
      const forward = keydown(p2, 'Tab')
      expect(forward.defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(inner)
      keydown(inner, 'Tab')
      expect(document.activeElement).toBe(document.getElementById('p1'))
      popup.focus()
      keydown(popup, 'Tab', { shiftKey: true })
      expect(document.activeElement).toBe(inner)
      keydown(inner, 'Tab', { shiftKey: true })
      expect(document.activeElement).toBe(p2)
    })

    it('leaves Tab inside the Popup to the browser', () => {
      setup()
      const p1 = document.getElementById('p1')!
      p1.focus()
      expect(keydown(p1, 'Tab').defaultPrevented).toBe(false)
    })

    it('goes to the tabbable after the target when not trapped', () => {
      setup({ modal: false })
      const p2 = document.getElementById('p2')!
      p2.focus()
      keydown(p2, 'Tab')
      expect(document.activeElement).toBe(document.getElementById('after'))
    })
  })

  describe('return focus', () => {
    it('keeps the default while the element focused before the opening is connected', () => {
      const { controller } = setup()
      const before = document.getElementById('before') as HTMLElement
      const trigger = document.getElementById('after') as HTMLElement
      before.focus()
      controller.prepareOpen(undefined, 'none')
      expect(controller.getReturnFocus([trigger])).toBe(true)
    })

    it('falls back to a connected trigger when that element is gone', () => {
      const { controller } = setup()
      const inner = document.getElementById('a-inner') as HTMLElement
      const trigger = document.getElementById('after') as HTMLElement
      inner.focus()
      controller.prepareOpen(undefined, 'none')
      inner.remove()
      const detached = document.createElement('button')
      expect(controller.getReturnFocus([detached, trigger])).toBe(trigger)
      expect(controller.getReturnFocus([detached])).toBe(true)
    })
  })
})
