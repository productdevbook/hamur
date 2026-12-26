import { isElement } from '@floating-ui/utils/dom'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import {
  IMAGE_COMPARE_LABEL_WARNING,
  REASONS,
  SLIDER_COMPOSITE_KEYS,
  SLIDER_KEYS,
  createGenericEventDetails,
  getImageCompareAriaValueText,
  getImageCompareDividerStyle,
  getImageCompareHandleStyle,
  getImageCompareKeyDownValue,
  getImageCompareLayerStyle,
  getImageCompareRootStyle,
  getImageCompareValue,
  getImageCompareValueAtPointer,
  getRangeLocale,
  getSliderWritingMode,
  styleToString,
} from '@hamur/ui-core'
import type { ImageCompareLayout, ImageCompareOrientation } from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, ref } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  PartContext,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { INTERACTIVE_SELECTOR } from './interactive'
import { matchesFocusVisible } from './popups/element'
import { Timeout } from './popups/timeout'
import { restoreFocusVisible } from './slider'

export type ImageCompareChangeReason =
  | typeof REASONS.inputChange
  | typeof REASONS.trackPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.pointer
  | typeof REASONS.none

/** What `onValueCommitted` receives besides the value. */
export interface ImageCompareCommitDetails {
  reason: ImageCompareChangeReason
  event: Event
}

const imageCompareOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<number>({
    controlled: true,
    default: 50,
    reasons: [
      REASONS.inputChange,
      REASONS.trackPress,
      REASONS.drag,
      REASONS.keyboard,
      REASONS.pointer,
      REASONS.none,
    ],
    doc: 'The share in percent of the Before layer that shows, from the start edge.',
  }),
  onValueCommitted: /* @__PURE__ */ opt.callback<
    (value: number, details: ImageCompareCommitDetails) => void
  >({ doc: 'Callback fired when a change is committed: on release, per key, per input change.' }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'] as const, {
    default: 'horizontal',
    doc: 'The axis the divider moves along.',
  }),
  step: /* @__PURE__ */ opt.number({
    default: 1,
    doc: 'The granularity of the value, in percent.',
  }),
  largeStep: /* @__PURE__ */ opt.number({
    default: 10,
    doc: 'The percent moved by Page Up/Page Down and Shift + an arrow key.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  moveOnHover: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the divider follows a mouse that moves over the comparison.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({
    doc: 'The locale used by `Intl.NumberFormat` when formatting the value text.',
  }),
  /** The text direction, which the layout and the arrow keys follow. */
  direction: /* @__PURE__ */ opt.value<'ltr' | 'rtl'>({ internal: true, default: 'ltr' }),
})

export type ImageCompareOptions = ResolvedOptions<typeof imageCompareOptions>

export interface ImageCompareView {
  readonly value: number | undefined
  readonly dragging: boolean
  readonly hydrated: boolean
}

export interface ImageCompareInputProps {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  'aria-describedby'?: string | undefined
  'aria-valuetext'?: string | undefined
  getAriaValueText?: ((formattedValue: string, value: number) => string) | null | undefined
}

/** The value in percent: clamped to `0..100` and rounded to `step`. */
export const getImageCompareRootValue = (state: ImageCompareView, options: ImageCompareOptions) =>
  getImageCompareValue(state.value ?? 50, options.step)

const isDisabled = (_state: ImageCompareView, options: ImageCompareOptions) =>
  Boolean(options.disabled)
const isVertical = (options: ImageCompareOptions) => options.orientation === 'vertical'
const layoutOf = (options: ImageCompareOptions): ImageCompareLayout => ({
  orientation: options.orientation as ImageCompareOrientation,
  rtl: options.direction === 'rtl',
})
const flag = (on: unknown) => (on ? '' : undefined)
const fingerOf = (event: PointerEvent) => ({ x: event.clientX, y: event.clientY })

const orientation = {
  'data-orientation': (_: ImageCompareView, options: ImageCompareOptions) => options.orientation,
}
const shared = {
  ...orientation,
  'data-dragging': (state: ImageCompareView) => flag(state.dragging),
  'data-disabled': (state: ImageCompareView, options: ImageCompareOptions) =>
    flag(isDisabled(state, options)),
}

/** The state every part's `render`, `className` and `style` receive. */
const partState = (state: ImageCompareView, options: ImageCompareOptions) => ({
  value: getImageCompareRootValue(state, options),
  orientation: options.orientation,
  dragging: state.dragging,
  disabled: isDisabled(state, options),
})

// So that VoiceOver's focus indicator matches the handle's dimensions.
const getInputStyle = (_: ImageCompareView, options: ImageCompareOptions) =>
  styleToString({
    ...visuallyHidden,
    width: '100%',
    height: '100%',
    writingMode: getSliderWritingMode(isVertical(options), options.direction === 'rtl'),
  })

function getAriaValueText(
  state: ImageCompareView,
  options: ImageCompareOptions,
  props: ImageCompareInputProps,
) {
  return getImageCompareAriaValueText({
    value: getImageCompareRootValue(state, options),
    locale: getRangeLocale(options.locale, state.hydrated),
    ariaValueText: props['aria-valuetext'],
    getAriaValueText: props.getAriaValueText,
  })
}

export interface ImageCompareApi {
  changeInput(next: number, reason: ImageCompareChangeReason, event: Event): void
  attachRoot(element: Element, part: PartContext): () => void
  attachHandle(element: Element): () => void
  attachInput(element: Element, part: PartContext): () => void
  rootPointerDown(event: PointerEvent): void
  rootPointerMove(event: PointerEvent): void
  rootPointerLeave(event: PointerEvent): void
  inputChange(event: Event): void
  inputFocus(event: FocusEvent): void
  inputBlur(event: FocusEvent): void
  inputKeyDown(event: KeyboardEvent, part: PartContext): void
  /** Whether the input is being blurred and focused again to show `:focus-visible`. */
  isRestoringFocus(): boolean
}

interface Session {
  pointerId: number
  touch: boolean
  start: { x: number; y: number }
  /** The px between the press and the Handle's centre along the axis, `0` off the Handle. */
  offset: number
  /** A touch drags once it moved along the axis; a mouse or a pen from the press. */
  dragging: boolean
  changed: boolean
  reason: ImageCompareChangeReason
}

interface ImageCompareRuntime {
  readonly api: ImageCompareApi
  destroy(): void
}

function createImageCompareRuntime(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
  change(key: 'value', value: unknown, init: object): boolean
}): ImageCompareRuntime {
  const state = context.state as ImageCompareView
  const options = context.options as ImageCompareOptions
  const set = (key: string, value: unknown) => context.set(key, value)
  let root: HTMLElement | null = null
  let handle: HTMLElement | null = null
  let input: HTMLInputElement | null = null
  let session: Session | null = null
  let hovered = false
  let restoring = false
  let applied: number | undefined
  const value = () => getImageCompareRootValue(state, options)
  const disabled = () => isDisabled(state, options)

  const setValue = (next: number, reason: ImageCompareChangeReason, event: Event) => {
    if (next === (applied ?? value())) return false
    const kept = context.change('value', next, { reason, event })
    if (kept) applied = next
    return kept
  }
  const commit = (reason: ImageCompareChangeReason, event: Event) => {
    options.onValueCommitted?.(
      applied ?? value(),
      createGenericEventDetails(reason, event) as unknown as ImageCompareCommitDetails,
    )
  }
  const changeInput = (next: number, reason: ImageCompareChangeReason, event: Event) => {
    applied = undefined
    if (setValue(getImageCompareValue(next, options.step), reason, event)) commit(reason, event)
  }
  // The value a change applied is the latest until the next render or gesture: the app may refuse it.
  const stopValue = context.instance.watch((tracker) => {
    void context.instance.view(tracker).state.value
    applied = undefined
  })

  const valueAt = (finger: { x: number; y: number }, offset: number) =>
    getImageCompareValueAtPointer({
      ...layoutOf(options),
      rect: root!.getBoundingClientRect(),
      finger,
      offset,
      step: options.step,
    })
  const move = (
    finger: { x: number; y: number },
    reason: ImageCompareChangeReason,
    event: Event,
  ) => {
    if (!root || !session) return
    if (setValue(valueAt(finger, session.offset), reason, event)) {
      session.changed = true
      session.reason = reason
    }
  }
  const focusInput = () =>
    input?.focus({ preventScroll: true, focusVisible: false } as FocusOptions)

  const handleMove = (event: PointerEvent) => {
    if (!session || event.pointerId !== session.pointerId) return
    if (!session.touch && event.buttons === 0) {
      handleUp(event)
      return
    }
    if (!session.dragging) {
      const dx = Math.abs(event.clientX - session.start.x)
      const dy = Math.abs(event.clientY - session.start.y)
      const [along, across] = isVertical(options) ? [dy, dx] : [dx, dy]
      if (along === 0 || along <= across) return
      session.dragging = true
      set('dragging', true)
      focusInput()
    }
    move(fingerOf(event), REASONS.drag, event)
  }
  const handleUp = (event: PointerEvent) => {
    if (!session || event.pointerId !== session.pointerId) return
    if (session.touch && !session.dragging) {
      focusInput()
      move(fingerOf(event), REASONS.trackPress, event)
    }
    const { changed, reason } = session
    end(event)
    if (changed) commit(reason, event)
  }
  const handleCancel = (event: PointerEvent) => {
    if (!session || event.pointerId !== session.pointerId) return
    end(event)
  }
  const end = (event?: PointerEvent) => {
    if (!session) return
    if (event && root?.hasPointerCapture?.(event.pointerId)) {
      root.releasePointerCapture(event.pointerId)
    }
    session = null
    if (state.dragging) set('dragging', false)
    const doc = ownerDocument(root)
    doc.removeEventListener('pointermove', handleMove)
    doc.removeEventListener('pointerup', handleUp)
    doc.removeEventListener('pointercancel', handleCancel)
  }

  const api: ImageCompareApi = {
    changeInput,
    attachRoot(el, part) {
      root = el as HTMLElement
      const sync = () => {
        if (!disabled()) return
        end()
        // Firefox and Safari keep the focus on an element that becomes disabled.
        const focused = activeElement(ownerDocument(el))
        if (contains(el, focused)) (focused as HTMLElement).blur()
      }
      const stop = part.watchProps?.(sync)
      sync()
      return () => {
        stop?.()
        end()
        if (root === el) root = null
      }
    },
    attachHandle(el) {
      handle = el as HTMLElement
      return () => {
        if (handle === el) handle = null
      }
    },
    attachInput(el, part) {
      input = el as HTMLInputElement
      const named = new Timeout()
      const hasName = () => el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby')
      const sync = () => {
        if (process.env.NODE_ENV === 'production') return
        if (hasName()) {
          named.clear()
          return
        }
        // A tick later, so a label that an adapter writes after the first commit counts.
        named.start(0, () => {
          if (!hasName()) warn(IMAGE_COMPARE_LABEL_WARNING)
        })
      }
      const stop = part.watchProps?.(sync)
      sync()
      return () => {
        stop?.()
        named.clear()
        if (input === el) input = null
      }
    },
    rootPointerDown(event) {
      if (
        !root ||
        session ||
        disabled() ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.isPrimary === false
      ) {
        return
      }
      const target = getTarget(event)
      if (!isElement(target)) return
      const hit = closest(target as Element, INTERACTIVE_SELECTOR)
      if (hit && hit !== root && contains(root, hit) && !(handle && contains(handle, hit))) return
      const onHandle = Boolean(handle && contains(handle, target as Element))
      let offset = 0
      if (handle && onHandle) {
        const box = handle.getBoundingClientRect()
        offset = isVertical(options)
          ? event.clientY - (box.top + box.bottom) / 2
          : event.clientX - (box.left + box.right) / 2
      }
      const touch = event.pointerType === 'touch'
      applied = undefined
      session = {
        pointerId: event.pointerId,
        touch,
        start: fingerOf(event),
        offset,
        dragging: !touch,
        changed: false,
        reason: REASONS.trackPress,
      }
      if (!touch) {
        // Keeps the press from starting a text selection and from moving focus to the body.
        event.preventDefault()
        focusInput()
        set('dragging', true)
        if (!onHandle) move(fingerOf(event), REASONS.trackPress, event)
      }
      if (typeof root.setPointerCapture === 'function') {
        try {
          root.setPointerCapture(event.pointerId)
        } catch {
          // A synthetic pointer has no active pointer to capture.
        }
      }
      const doc = ownerDocument(root)
      doc.addEventListener('pointermove', handleMove, { passive: true })
      doc.addEventListener('pointerup', handleUp)
      doc.addEventListener('pointercancel', handleCancel)
    },
    rootPointerMove(event) {
      if (
        !root ||
        session ||
        !options.moveOnHover ||
        disabled() ||
        event.pointerType !== 'mouse' ||
        event.buttons !== 0
      ) {
        return
      }
      if (setValue(valueAt(fingerOf(event), 0), REASONS.pointer, event)) hovered = true
    },
    rootPointerLeave(event) {
      if (!hovered) return
      hovered = false
      commit(REASONS.pointer, event)
      applied = undefined
    },
    inputChange(event) {
      if (input && !disabled()) changeInput(input.valueAsNumber, REASONS.inputChange, event)
    },
    inputFocus(event) {
      const wasRestoring = restoring
      restoring = false
      if (wasRestoring) event.stopPropagation()
    },
    inputBlur(event) {
      if (restoring) event.stopPropagation()
    },
    inputKeyDown(event, part) {
      if (event.defaultPrevented || disabled() || !SLIDER_KEYS.has(event.key)) return
      if (SLIDER_COMPOSITE_KEYS.has(event.key)) event.stopPropagation()
      const next = getImageCompareKeyDownValue({
        ...layoutOf(options),
        key: event.key,
        shiftKey: event.shiftKey,
        value: value(),
        step: options.step,
        largeStep: options.largeStep,
      })
      if (next === null) return
      const el = part.el as HTMLInputElement
      if (!matchesFocusVisible(el)) {
        restoring = true
        restoreFocusVisible(el)
      }
      changeInput(next, REASONS.keyboard, event)
      event.preventDefault()
    },
    isRestoringFocus: () => restoring,
  }
  return {
    api,
    destroy() {
      end()
      stopValue()
    },
  }
}

// An instance destroyed and kept again in the same task (React's StrictMode) keeps its runtime.
const runtimes = new WeakMap<AnyInstance, ImageCompareRuntime>()
function release(instance: AnyInstance, runtime: ImageCompareRuntime) {
  queueMicrotask(() => {
    if (runtimes.get(instance) !== runtime) return
    if (instance.destroyed) {
      runtimes.delete(instance)
      runtime.destroy()
    } else {
      instance.own(() => release(instance, runtime))
    }
  })
}

/**
 * ImageCompare as a primitive (01 · The primitive): two layers stacked in one grid cell, each
 * clipped at the position, a divider and a handle at it, and the handle's `<input type="range">`
 * (the `input` slot, which a renderer nests in the handle), the slider and the focus target. The
 * Root is the press surface: a mouse or a pen moves the divider at the press, a touch drags once
 * it moves along the axis and moves it at a tap's release, so the page still scrolls across it.
 */
export const imageComparePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'image-compare',
  options: imageCompareOptions,
  state: () => ({ dragging: false, hydrated: false }),
  client: () => ({ hydrated: true }),
  api: (context): ImageCompareApi => {
    const { instance } = context
    let runtime = runtimes.get(instance)
    if (!runtime) runtimes.set(instance, (runtime = createImageCompareRuntime(context as never)))
    const kept = runtime
    context.own(() => release(instance, kept))
    return runtime.api
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        style: (state, options) =>
          styleToString(
            getImageCompareRootStyle(
              getImageCompareRootValue(state, options),
              options.orientation as ImageCompareOrientation,
              state.dragging,
            ),
          ),
        ...shared,
      },
      on: {
        pointerdown: (event, part) => part.api.rootPointerDown(event),
        pointermove: (event, part) => part.api.rootPointerMove(event),
        pointerleave: (event, part) => part.api.rootPointerLeave(event),
      },
      bind: (el, part) => part.api.attachRoot(el, part),
      state: partState,
    }),
    before: slot({
      attrs: {
        style: (_, options) =>
          styleToString(getImageCompareLayerStyle('before', layoutOf(options))),
        ...orientation,
      },
      state: partState,
    }),
    after: slot({
      attrs: {
        style: (_, options) => styleToString(getImageCompareLayerStyle('after', layoutOf(options))),
        ...orientation,
      },
      state: partState,
    }),
    divider: slot({
      attrs: {
        'aria-hidden': 'true',
        style: (_, options) => styleToString(getImageCompareDividerStyle(layoutOf(options))),
        ...orientation,
        'data-dragging': shared['data-dragging'],
      },
      state: partState,
    }),
    handle: slot({
      attrs: {
        style: (_, options) => styleToString(getImageCompareHandleStyle(layoutOf(options))),
        ...shared,
      },
      bind: (el, part) => part.api.attachHandle(el),
      state: partState,
    }),
    input: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-describedby': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-valuetext': /* @__PURE__ */ opt.string({
          doc: 'A string value forwarded to the `aria-valuetext` attribute of the `input`.',
        }),
        getAriaValueText: /* @__PURE__ */ opt.callback<
          (formattedValue: string, value: number) => string
        >({
          doc: 'A function which returns a string value for the `aria-valuetext` attribute of the `input`.',
        }),
      },
      attrs: {
        'aria-label': (_, __, props) => props['aria-label'],
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-describedby': (_, __, props) => props['aria-describedby'],
        'aria-valuetext': getAriaValueText,
        'aria-orientation': (_, options) => (isVertical(options) ? 'vertical' : undefined),
        'aria-controls': /* @__PURE__ */ ref(['before', 'after']),
        disabled: (state, options) => flag(isDisabled(state, options)),
        max: '100',
        min: '0',
        step: (_, options) => String(options.step),
        type: 'range',
        value: (state, options) => String(getImageCompareRootValue(state, options)),
        style: getInputStyle,
      },
      on: {
        change: (event, part) => part.api.inputChange(event),
        focus: (event, part) => part.api.inputFocus(event),
        blur: (event, part) => part.api.inputBlur(event),
        keydown: (event, part) => part.api.inputKeyDown(event, part),
      },
      bind: (el, part) => part.api.attachInput(el, part),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const imageCompareTags = {
  root: 'div',
  before: 'div',
  after: 'div',
  divider: 'div',
  handle: 'div',
  input: 'input',
} as const

const ATTRIBUTES = {
  'data-orientation': 'Indicates the orientation of the comparison.',
  'data-dragging': 'Present while the user is dragging.',
  'data-disabled': 'Present when the comparison is disabled.',
}
const LAYER_ATTRIBUTES = { 'data-orientation': ATTRIBUTES['data-orientation'] }
const DIVIDER_ATTRIBUTES = {
  'data-orientation': ATTRIBUTES['data-orientation'],
  'data-dragging': ATTRIBUTES['data-dragging'],
}
// The parts' state is the Root's, as React's types name it.
const ROOT_STATE_PROPS = {
  className: { type: 'string | ((state: ImageCompareRootState) => string | undefined)' },
  style: {
    type: 'React.CSSProperties | ((state: ImageCompareRootState) => React.CSSProperties | undefined)',
  },
  render: {
    type: 'React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<HTMLProps, ImageCompareRootState>',
  },
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const imageCompareDocs = {
  component: 'ImageCompare',
  source: 'packages/ui-dom/src/image-compare.ts',
  parts: {
    After: {
      slot: 'after',
      export: 'ImageCompareAfter',
      description:
        'The second layer, shown from the position to the end edge.\nRenders a `<div>` element.',
      attributes: LAYER_ATTRIBUTES,
      props: ROOT_STATE_PROPS,
    },
    Before: {
      slot: 'before',
      export: 'ImageCompareBefore',
      description:
        'The first layer, shown from the start edge up to the position.\nRenders a `<div>` element.',
      attributes: LAYER_ATTRIBUTES,
      props: ROOT_STATE_PROPS,
    },
    Divider: {
      slot: 'divider',
      export: 'ImageCompareDivider',
      description:
        'The line at the position, across the comparison, hidden from assistive technology.\nRenders a `<div>` element.',
      attributes: DIVIDER_ATTRIBUTES,
      props: ROOT_STATE_PROPS,
    },
    Handle: {
      slot: 'handle',
      export: 'ImageCompareHandle',
      description:
        'The grip at the position. It holds the visually hidden `<input type="range">` that takes\nfocus and the keys.\nRenders a `<div>` element and a nested `<input type="range">`.',
      attributes: ATTRIBUTES,
      accepted: ['aria-describedby', 'aria-label', 'aria-labelledby', 'tabIndex'],
      props: {
        ...ROOT_STATE_PROPS,
        'aria-valuetext': {
          type: 'string',
          default: null,
          required: false,
          description:
            'A string value forwarded to the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.\nIgnored when `getAriaValueText` is provided.',
        },
        getAriaValueText: {
          type: '((formattedValue: string, value: number) => string) | null',
          default: null,
          required: false,
          description:
            'A function which returns a string value for the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.\nReceives the formatted value ("50%") and the value. By default the value is spelled with the long unit ("50 percent").',
        },
        inputRef: {
          type: 'React.Ref<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A ref to access the nested input element.',
        },
        onBlur: {
          type: 'React.FocusEventHandler<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A blur handler forwarded to the `input`.',
        },
        onFocus: {
          type: 'React.FocusEventHandler<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A focus handler forwarded to the `input`.',
        },
        onKeyDown: {
          type: 'React.KeyboardEventHandler<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A keydown handler forwarded to the `input`.',
        },
        tabIndex: {
          type: 'number',
          default: null,
          required: false,
          description: 'Optional tab index attribute forwarded to the `input`.',
        },
      },
    },
    Root: {
      slot: 'root',
      export: 'ImageCompareRoot',
      description:
        'Groups all parts of the comparison and takes presses and drags anywhere on it.\nRenders a `<div>` element.',
      options: true,
      attributes: ATTRIBUTES,
      cssVariables: {
        '--image-compare-position': {
          description: 'The position of the divider in percent, inherited by every part.',
          type: 'percentage',
        },
      },
      props: {
        defaultValue: {
          type: 'number',
          description:
            'The uncontrolled value when the comparison is initially rendered.\n\nTo render a controlled comparison, use the `value` prop instead.',
        },
        value: {
          type: 'number',
          description:
            'The share in percent of the Before layer that shows, from the start edge: 0 shows only\nthe After layer, 100 only the Before layer. Clamped to 0..100 and rounded to `step`.',
        },
        onValueChange: {
          type: '((value: number, eventDetails: ImageCompareRootChangeEventDetails) => void)',
          description:
            "Callback fired when the value changes.\n\nThe `eventDetails.reason` indicates what triggered the change:\n\n- `'input-change'` when the range input emits a change event (for example, from assistive technology)\n- `'track-press'` when the comparison is pressed or tapped\n- `'drag'` while dragging\n- `'keyboard'` for keyboard input\n- `'pointer'` when the divider follows the mouse (`moveOnHover`)\n- `'none'` when the change is triggered without a specific interaction",
        },
        onValueCommitted: {
          type: '((value: number, eventDetails: ImageCompareRootCommitEventDetails) => void)',
          description:
            'Callback fired when a change is committed: on release, per key, per input change, and\nwhen the mouse leaves after `moveOnHover` moved the divider.\nDoes not fire if the value did not change, if the change was canceled, or when the browser\ncancels a touch.\n**Warning**: This is a generic event, not a change event.',
        },
        orientation: {
          description:
            'The axis the divider moves along. Horizontal puts the Before layer at the inline start\n(the right in a right-to-left direction), vertical at the top.',
        },
        step: { description: 'The granularity of the value, in percent.' },
        largeStep: {
          description: 'The percent moved by Page Up/Page Down and Shift + an arrow key.',
        },
        moveOnHover: {
          description:
            'Whether the divider follows a mouse that moves over the comparison. Touch never hovers.',
        },
        locale: {
          type: 'Intl.LocalesArgument',
          description:
            "The locale used by `Intl.NumberFormat` when formatting the value text.\nDefaults to the user's runtime locale.\nWhen server rendering, `en-US` is used until hydration.",
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const imageCompareSamples = {
  value: [0, 37.5, 100],
  defaultValue: [undefined, 25],
  step: [undefined, 0.5],
}

export const imageCompareTree: PartTree = {
  component: 'ImageCompare',
  root: {
    part: 'Root',
    options: true,
    bind: { value: 'value' },
    handlers: { onValueChange: 'value?' },
    children: [
      { part: 'Before', children: ['Before'] },
      { part: 'After', children: ['After'] },
      { part: 'Divider' },
      { part: 'Handle', props: { 'aria-label': 'Comparison' } },
    ],
  },
}
