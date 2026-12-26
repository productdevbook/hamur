import { ownerDocument } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import {
  REASONS,
  clampValue,
  createFieldFocusTracker,
  createGenericEventDetails,
  getOTPActiveIndex,
  getOTPFieldConfig,
  getOTPFocusRedirectIndex,
  getOTPInputCommit,
  getOTPInputId,
  getOTPInputStateParts,
  getOTPKeyDownAction,
  hasValidOTPLength,
  normalizeOTPValue,
  normalizeOTPValueWithDetails,
  resolveOTPValue,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  hiddenInputStyle,
  opt,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Behavior,
  Context,
  FieldState,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { stopEvent } from './popups/event'
import type { PartTree } from '@hamur/ui-core/primitive/index'

/** Focuses the slot at `index` (clamped to the rendered slots) and selects its character. */
export function focusOTPInput(inputs: ReadonlyArray<HTMLInputElement | null>, index: number) {
  const targetIndex = clampValue(index, 0, Math.max(inputs.length - 1, 0))
  const target = inputs[targetIndex]
  target?.focus()
  target?.select()
}

/** The index of the focused slot, or `-1` when no slot has focus. */
export function getFocusedOTPInputIndex(
  root: Element | null,
  inputs: ReadonlyArray<HTMLInputElement | null>,
) {
  const focusedElement = activeElement(ownerDocument(root))
  return focusedElement ? inputs.indexOf(focusedElement as HTMLInputElement) : -1
}

/** Selects a slot's character when it takes focus, so the next key replaces it. */
export function selectOTPInput(input: HTMLInputElement) {
  input.select()
}

/** Puts a slot's character back after every typed character was rejected. */
export function restoreOTPInput(input: HTMLInputElement, slotValue: string) {
  input.value = slotValue
  input.select()
}

/**
 * Submits the form that owns the OTP field. The hidden input only renders for a valid `length`
 * and the slots may be portaled, so prefer the hidden input's form before falling back to the
 * first slot. An explicit `form` id wins when it names a `<form>`.
 */
export function requestOTPFormSubmit(options: {
  root: HTMLElement | null
  hiddenInput: HTMLInputElement | null
  firstInput: HTMLInputElement | null
  formId: string | undefined
}) {
  let formElement = options.hiddenInput?.form ?? options.firstInput?.form ?? null

  if (options.formId) {
    const root = options.root?.getRootNode() ?? ownerDocument(options.root)
    const associatedElement = (root as Document | ShadowRoot).getElementById?.(options.formId)
    if (associatedElement?.tagName === 'FORM') {
      formElement = associatedElement as HTMLFormElement
    }
  }

  if (formElement && typeof formElement.requestSubmit === 'function') {
    formElement.requestSubmit()
  }
}

/** What the framework gives the root (the `renderer` option, which no author sets). */
export interface OTPFieldRenderer {
  /** The text direction of the framework's direction context: the arrow keys follow it. */
  direction?: string | undefined
  /**
   * The id the framework generates for the first input when neither the root nor a Field names
   * one (React's `useBaseUiId`, absent on React 17's server); the inputs' and the hidden input's
   * ids derive from it. Left out, they derive from the Field control's generated id.
   */
  id?: string | undefined
  /** The root's own `aria-labelledby`: the group's name, which the inputs do not inherit. */
  labelledBy?: string | undefined
}

export type OTPFieldChangeReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof REASONS.inputPaste
  | typeof REASONS.keyboard
type InputReason = typeof REASONS.inputChange | typeof REASONS.inputPaste
/** The details of `onValueInvalid` and `onValueComplete`. */
export interface OTPFieldGenericDetails {
  reason: InputReason
  event: Event
}
const otpFieldOptions = /* @__PURE__ */ defineOptions({
  id: /* @__PURE__ */ opt.id({ doc: 'The id of the first input element.' }),
  value: /* @__PURE__ */ opt.value<string, OTPFieldChangeReason>({
    controlled: true,
    default: '',
    reasons: [REASONS.inputChange, REASONS.inputClear, REASONS.inputPaste, REASONS.keyboard],
    doc: 'The OTP value.',
  }),
  length: /* @__PURE__ */ opt.number({ required: true, doc: 'The number of OTP input slots.' }),
  autoComplete: /* @__PURE__ */ opt.string({
    default: 'one-time-code',
    doc: 'The input autocomplete attribute. Applied to the first slot and hidden validation input.',
  }),
  form: /* @__PURE__ */ opt.string({
    doc: 'A string specifying the `form` element with which the hidden input is associated.',
  }),
  autoSubmit: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether to submit the owning form when the OTP becomes complete.',
  }),
  mask: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the slot inputs should mask entered characters.',
  }),
  inputMode: /* @__PURE__ */ opt.string({
    doc: 'The virtual keyboard hint applied to the slot inputs and hidden validation input.',
  }),
  validationType: /* @__PURE__ */ opt.enum(['numeric', 'alpha', 'alphanumeric', 'none'], {
    default: 'numeric',
    doc: 'The type of input validation to apply to the OTP value.',
  }),
  normalizeValue: /* @__PURE__ */ opt.callback<(value: string) => string>({
    doc: 'Function that normalizes the OTP value after whitespace and `validationType` filtering.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must enter a value before submitting a form.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the field value.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  onValueInvalid: /* @__PURE__ */ opt.callback<
    (value: string, details: OTPFieldGenericDetails) => void
  >({
    doc: 'Callback fired when entered text contains characters that are rejected by validation or normalization.',
  }),
  onValueComplete: /* @__PURE__ */ opt.callback<
    (value: string, details: OTPFieldGenericDetails) => void
  >({
    doc: 'Callback function that is fired when the OTP value becomes complete.',
  }),
  renderer: /* @__PURE__ */ opt.value<OTPFieldRenderer | undefined>(),
})

const slotProps = /* @__PURE__ */ defineOptions({
  key: /* @__PURE__ */ opt.number({
    doc: 'The input index, from the render order.',
    internal: true,
  }),
  'aria-label': /* @__PURE__ */ opt.string({
    doc: 'The input label; ignored on the first input, which the field label names.',
  }),
})

type OTPFieldOptions = ResolvedOptions<typeof otpFieldOptions>

const otpFieldState = (options: OTPFieldOptions & { defaultValue?: string | undefined }) => ({
  focusedIndex: Math.min(
    Array.from(
      normalizeOTPValue(
        options.value ?? options.defaultValue,
        options.length,
        options.validationType,
        options.normalizeValue,
      ),
    ).length,
    options.length - 1,
  ),
  focused: false,
  /** The slot an IME composition edits (not on Android) and its buffered text. */
  composing: null as { index: number; value: string } | null,
  /** The first input: the Field's control and the element its label search starts at. */
  inputElement: undefined as HTMLInputElement | undefined,
  controlElement: undefined as HTMLElement | undefined,
})

export interface OTPFieldView {
  readonly value: string
  readonly focusedIndex: number
  readonly focused: boolean
  readonly composing: { index: number; value: string } | null
  readonly field: FieldState
  readonly inputElement: HTMLInputElement | undefined
}
interface SlotFlags {
  key?: number | undefined
  'aria-label'?: string | undefined
}

/** The OTP value: the state's, normalized. */
export const getOTPFieldValue = (state: { readonly value: string }, options: OTPFieldOptions) =>
  normalizeOTPValue(state.value, options.length, options.validationType, options.normalizeValue)

const isDisabled = (state: OTPFieldView, options: OTPFieldOptions) =>
  options.disabled || state.field.disabled
const nameOf = (state: OTPFieldView, options: OTPFieldOptions) => state.field.name ?? options.name
/** The id of the first input: the root's, the Field's, or the renderer's generated one. */
function baseId(state: OTPFieldView, options: OTPFieldOptions) {
  const { controlId, id } = state.field
  const renderer = options.renderer
  return renderer && 'id' in renderer && options.id === undefined && controlId === `${id}-control`
    ? renderer.id
    : controlId
}
const indexOf = (props: SlotFlags) => props.key ?? 0
const on = (flag: unknown) => (flag ? '' : undefined)
const configOf = (options: OTPFieldOptions) =>
  getOTPFieldConfig(options.validationType, options.length, options.inputMode)
const slotValueOf = (state: OTPFieldView, options: OTPFieldOptions, props: SlotFlags) =>
  Array.from(getOTPFieldValue(state, options))[indexOf(props)] ?? ''
const activeIndexOf = (state: OTPFieldView, options: OTPFieldOptions) =>
  getOTPActiveIndex(
    state.focused,
    state.focusedIndex,
    Array.from(getOTPFieldValue(state, options)).length,
    options.length,
  )
const rootState = (state: OTPFieldView, options: OTPFieldOptions) => {
  const value = getOTPFieldValue(state, options)
  const { field } = state
  return {
    disabled: isDisabled(state, options),
    touched: field.touched,
    dirty: field.dirty,
    valid: field.valid,
    filled: value !== '',
    focused: state.focused,
    complete: Array.from(value).length === options.length,
    length: options.length,
    readOnly: options.readOnly,
    required: options.required,
    value,
  }
}
const sharedAttrs = {
  'data-disabled': (state: OTPFieldView, options: OTPFieldOptions) =>
    on(isDisabled(state, options)),
  'data-focused': (state: OTPFieldView) => on(state.focused),
  'data-complete': (state: OTPFieldView, options: OTPFieldOptions) =>
    on(Array.from(getOTPFieldValue(state, options)).length === options.length),
  'data-readonly': (_: OTPFieldView, options: OTPFieldOptions) => on(options.readOnly),
  'data-required': (_: OTPFieldView, options: OTPFieldOptions) => on(options.required),
}

export interface OTPFieldApi {
  /** The root's element (its `bind`): the value's effects run after each of its commits. */
  attachRoot(element: Element, part: PartContext): () => void
  /** An input's element (its `bind`), registered under its index. */
  attachSlot(element: HTMLInputElement, part: PartContext): () => void
  /** The hidden input's element (its `bind`). */
  attachHidden(element: HTMLInputElement): () => void
  /** Focuses the input at `index` and selects its character. */
  focusInput(index: number): void
  /** An input's events. */
  slotEvent(event: Event, part: PartContext): void
  /** The hidden input's events: its focus, an autofill's change and `invalid`. */
  hiddenEvent(event: Event): void
}

const NOOP = () => {}

/** The Field as `fieldScope()` gives it to the inputs' handlers. */
interface OTPFieldScope {
  readonly validationMode: string
  readonly focusOwnerRef: { current: unknown }
  readonly validation: { commit(value: unknown): void }
  setFocused(focused: boolean): void
  setTouched(touched: boolean): void
}

interface OTPFieldRuntime {
  readonly api: OTPFieldApi
  destroy(): void
}

function createOTPFieldRuntime(
  context: Context<typeof otpFieldOptions, ReturnType<typeof otpFieldState>>,
): OTPFieldRuntime {
  const { instance } = context
  const state = context.state as unknown as OTPFieldView
  const options = context.options as OTPFieldOptions
  const set = context.set as (key: string, value: unknown) => void
  const slots = new Map<number, HTMLInputElement>()
  let root: Element | null = null
  let hidden: HTMLInputElement | null = null
  let pendingFocus: { index: number; value: string } | null = null
  let pendingComplete: { value: string; details: OTPFieldGenericDetails } | null = null
  let lastValue = getOTPFieldValue(state, options)

  // In document order: an input's index can lag a render behind (leading inputs unmounted).
  const inputs = () =>
    [...slots.values()].sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
  const value = () => getOTPFieldValue(state, options)
  const focusInput = (index: number) => focusOTPInput(inputs(), index)
  const setFocused = (focused: boolean) => {
    if (state.focused !== focused) set('focused', focused)
  }
  // The Field's focus belongs to the input that last took it (`focusParts`), as a slider's thumbs.
  const scope = () =>
    (instance.api as unknown as { fieldScope(): OTPFieldScope | undefined }).fieldScope()
  let owner: Element | null = null
  /** The slot a composition runs in: a removed one ends without `compositionend` in Chromium. */
  let composingSlot: Element | null = null
  let track: ((focused: boolean) => void) | undefined
  const trackField = (focused: boolean) => {
    const field = scope()
    if (!field) return
    track ??= createFieldFocusTracker(
      () => isDisabled(state, options),
      field.focusOwnerRef as never,
      (next) => scope()?.setFocused(next),
    )
    track(focused)
  }
  const focusField = (element: Element) => {
    owner = element
    setFocused(true)
    trackField(true)
  }

  function completeValue(completed: string, details: OTPFieldGenericDetails) {
    options.onValueComplete?.(completed, details)
    if (options.autoSubmit) {
      requestOTPFormSubmit({
        root: root as HTMLElement | null,
        hiddenInput: hidden,
        firstInput: slots.get(0) ?? null,
        formId: options.form,
      })
    }
  }

  /** `onValueChange`, then the write unless canceled: the committed value, or `null`. */
  function setValue(next: string, reason: OTPFieldChangeReason, event: Event) {
    const resolved = resolveOTPValue({
      value: next,
      currentValue: value(),
      length: options.length,
      validationType: options.validationType,
      normalizeValue: options.normalizeValue,
      reason,
    })
    const complete = resolved.completes
      ? (createGenericEventDetails(reason, event) as OTPFieldGenericDetails)
      : null
    if (resolved.unchanged) {
      if (complete) completeValue(resolved.value, complete)
      return null
    }
    if (!context.change('value', resolved.value, { reason, event })) return null
    if (complete) pendingComplete = { value: resolved.value, details: complete }
    else if (Array.from(resolved.value).length !== options.length) pendingComplete = null
    return resolved.value
  }

  const reportInvalid = (raw: string, reason: InputReason, event: Event) =>
    options.onValueInvalid?.(
      raw,
      createGenericEventDetails(reason, event) as OTPFieldGenericDetails,
    )

  function commit(raw: string, reason: InputReason, event: Event, index: number) {
    const current = value()
    const slotValue = Array.from(current)[index] ?? ''
    const { didRejectCharacters, action } = getOTPInputCommit({
      rawValue: raw,
      reason,
      value: current,
      index,
      slotValue,
      length: options.length,
      validationType: options.validationType,
      normalizeValue: options.normalizeValue,
    })
    if (didRejectCharacters) reportInvalid(raw, reason, event)
    if (action.type === 'clear-slot') {
      setValue(action.value, REASONS.inputClear, event)
    } else if (action.type === 'restore-slot') {
      restoreOTPInput(event.target as HTMLInputElement, slotValue)
    } else if (action.type === 'replace') {
      const committed = setValue(action.value, reason, event)
      if (committed != null) pendingFocus = { index: action.focusIndex, value: committed }
    }
  }

  // The development warnings about `length`, after the root committed and after the inputs bound
  // (a renderer whose root commits before its children bind); `warn` logs a message once.
  const checkLength = () => {
    if (process.env.NODE_ENV === 'production') return
    const { length } = options
    if (!hasValidOTPLength(length)) {
      warn(
        `<OTPField.Root> \`length\` must be a positive integer. Received \`length={${String(length)}}\`.`,
      )
    } else if (slots.size !== 0 && slots.size !== length) {
      warn(
        '<OTPField.Root> `length` must match the number of rendered ' +
          `<OTPField.Input /> parts. Received \`length={${length}}\` but rendered ` +
          `${slots.size} input${slots.size === 1 ? '' : 's'}.`,
      )
    }
  }

  // The value's effects once the root committed it (upstream's `useValueChanged`).
  const rootCommit = () => {
    // A disabled group gives up the Field's focus; the tracker ignores a group that does not own it.
    if (isDisabled(state, options)) trackField(false)
    checkLength()
    const current = value()
    if (current === lastValue) return
    lastValue = current
    const focus = pendingFocus
    if (focus) {
      pendingFocus = null
      if (focus.value === current) focusInput(focus.index)
    }
    // A value that shrinks moves focus off the slots past the first empty one.
    const count = Array.from(current).length
    if (getFocusedOTPInputIndex(root, inputs()) > count) {
      focusInput(count)
      set('focusedIndex', count)
    }
    const complete = pendingComplete
    if (complete) {
      pendingComplete = null
      if (complete.value === current) completeValue(current, complete.details)
    }
  }

  // A focused group whose field turns disabled is no longer focused; enabled again, it is.
  let wasDisabled = false
  const stopDisabled = instance.watch((tracker) => {
    const view = instance.view(tracker)
    const disabled = isDisabled(
      view.state as unknown as OTPFieldView,
      view.options as unknown as OTPFieldOptions,
    )
    if (disabled === wasDisabled) return
    wasDisabled = disabled
    if (disabled) {
      setFocused(false)
      return
    }
    // The watch can run while the root renders; the Field update waits for it to end.
    queueMicrotask(() => {
      const active = root ? activeElement(ownerDocument(root)) : null
      const slot = [...slots.values()].find((element) => element === active)
      if (slot && !state.focused) {
        focusField(slot)
      }
    })
  })

  // Focus left the group: touched, unfocused, validated in the `onBlur` mode.
  function blurField() {
    const field = scope()
    if (!field) return
    field.setTouched(true)
    trackField(false)
    if (field.validationMode === 'onBlur') field.validation.commit(value())
  }

  // An `input` and the `change` after it in the same task (an autofill, a test) are one edit.
  let edit: [HTMLInputElement, string] | undefined
  const isRepeat = (element: HTMLInputElement) => {
    const repeat = edit?.[0] === element && edit[1] === element.value
    edit = [element, element.value]
    queueMicrotask(() => (edit = undefined))
    return repeat
  }

  function slotEvent(event: Event, part: PartContext) {
    const el = part.el as HTMLInputElement
    const index = indexOf(part.props as SlotFlags)
    const disabled = isDisabled(state, options)
    const { readOnly, length } = options
    const current = value()
    const slotValue = Array.from(current)[index] ?? ''
    switch (event.type) {
      case 'mousedown':
        if (event.defaultPrevented || disabled) return
        event.preventDefault()
        focusInput(index)
        return
      case 'focus': {
        if (event.defaultPrevented || disabled) return
        focusField(el)
        const redirect = getOTPFocusRedirectIndex(index, Array.from(current).length, length)
        if (redirect != null) {
          focusInput(redirect)
          return
        }
        set('focusedIndex', index)
        selectOTPInput(el)
        return
      }
      case 'blur':
        if (event.defaultPrevented) return
        // Focus moving to a sibling slot stays inside the root.
        if (contains(root, (event as FocusEvent).relatedTarget as Element | null)) return
        owner = null
        setFocused(false)
        blurField()
        return
      case 'compositionstart':
        // Some Android keyboards report all text as always composing: they commit on `input`.
        if (platform.os.android) return
        composingSlot = el
        set('composing', { index, value: slotValue })
        return
      case 'compositionend':
        if (state.composing == null) return
        set('composing', null)
        if (!disabled && !readOnly) commit(el.value, REASONS.inputChange, event, index)
        return
      case 'input':
      case 'change':
        if (event.defaultPrevented || disabled || readOnly) return
        if (state.composing != null) {
          set('composing', { index, value: el.value })
          return
        }
        if (isRepeat(el)) return
        commit(el.value, REASONS.inputChange, event, index)
        return
      case 'keydown': {
        // The IME owns editing until `compositionend`.
        if (event.defaultPrevented || disabled || state.composing != null) return
        const key = event as KeyboardEvent
        const action = getOTPKeyDownAction({
          key: key.key,
          ctrlKey: key.ctrlKey,
          metaKey: key.metaKey,
          altKey: key.altKey,
          rtl: options.renderer?.direction === 'rtl',
          readOnly,
          value: current,
          slotValue,
          index,
          length,
          inputValue: el.value,
          selectionStart: el.selectionStart,
          selectionEnd: el.selectionEnd,
        })
        if (action.type === 'ignore') return
        stopEvent(event)
        if (action.type === 'focus') {
          if (action.index != null) focusInput(action.index)
          return
        }
        const committed = setValue(action.value, REASONS.keyboard, event)
        if (committed != null) pendingFocus = { index: action.focusIndex, value: committed }
        return
      }
      case 'paste': {
        if (event.defaultPrevented || disabled || readOnly) return
        let raw = ''
        try {
          raw = (event as ClipboardEvent).clipboardData?.getData('text/plain') ?? ''
        } catch {
          if (process.env.NODE_ENV !== 'production') {
            warn('<OTPField.Input> could not read clipboard text during paste handling.')
          }
          return
        }
        event.preventDefault()
        commit(raw, REASONS.inputPaste, event, index)
      }
    }
  }

  function hiddenEvent(event: Event) {
    const target = event.target as HTMLInputElement
    if (event.type === 'invalid') {
      // Chrome shows no validation message for a zero-size input.
      target.style.width = '1px'
      target.style.height = '1px'
      return
    }
    if (event.type === 'focus') {
      focusInput(0)
      return
    }
    if (event.defaultPrevented || isDisabled(state, options) || options.readOnly) return
    if (isRepeat(target)) return
    const raw = target.value
    const [normalized, rejected] = normalizeOTPValueWithDetails(
      raw,
      options.length,
      options.validationType,
      options.normalizeValue,
    )
    if (rejected) reportInvalid(raw, REASONS.inputChange, event)
    const committed = setValue(normalized, REASONS.inputChange, event)
    if (committed != null && committed !== '') {
      pendingFocus = { index: Array.from(committed).length - 1, value: committed }
    }
  }

  const api: OTPFieldApi = {
    attachRoot(element, part) {
      root = element
      const stop = part.watchProps?.(rootCommit) ?? NOOP
      rootCommit()
      return () => {
        stop()
        if (root === element) root = null
      }
    },
    attachSlot(element, part) {
      const flags = part.props as SlotFlags
      const index = indexOf(flags)
      slots.set(index, element)
      queueMicrotask(checkLength)
      if (index === 0) {
        set('inputElement', element)
        set('controlElement', element)
      }
      if (process.env.NODE_ENV !== 'production' && index === 0 && flags['aria-label'] != null) {
        // A `<label>` placed after the field connects later in the same task.
        queueMicrotask(() => {
          if (slots.get(0) === element && !element.labels?.length)
            warn(
              '<OTPField.Input> ignores `aria-label` on the first input. Use a `<label>` or `<Field.Label>` to label the OTP field.',
            )
        })
      }
      return () => {
        if (slots.get(index) === element) slots.delete(index)
        if (state.inputElement === element) {
          set('inputElement', undefined)
          set('controlElement', undefined)
        }
        // An input that leaves the page with the focus gets no `blur`; one bound again under
        // another index (a leading input unmounted) keeps it.
        queueMicrotask(() => {
          if ([...slots.values()].includes(element)) return
          if (composingSlot === element) {
            composingSlot = null
            set('composing', null)
          }
          if (owner !== element) return
          owner = null
          setFocused(false)
          trackField(false)
        })
      }
    },
    attachHidden(element) {
      hidden = element
      return () => {
        if (hidden === element) hidden = null
      }
    },
    focusInput,
    slotEvent,
    hiddenEvent,
  }
  return { api, destroy: stopDisabled }
}

// An instance destroyed and kept again in the same task (React's StrictMode) keeps its runtime:
// the parts' effects run again before the root keeps it, on the destroyed instance.
const runtimes = new WeakMap<AnyInstance, OTPFieldRuntime>()
function release(instance: AnyInstance, runtime: OTPFieldRuntime) {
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

const slotHandler = (event: Event, part: PartContext<any, any, OTPFieldApi>) =>
  part.api.slotEvent(event, part)
const hiddenHandler = (event: Event, part: PartContext<any, any, OTPFieldApi>) =>
  part.api.hiddenEvent(event)

/** The hidden input is the `hiddenInput` capability's slot, which the renderer renders after the root. */
const hiddenCapability: Behavior = {
  name: 'otpFieldHiddenInput',
  capability: { name: 'hiddenInput', control: 'slot', slots: ['input'] },
}

/**
 * OTPField as a primitive (01 · The primitive): a `group` root, one input per character (the
 * `slot` slot, keyed by its index in the render order) and a hidden input that holds the whole
 * value for the form, autofill and the Field's validation. The Field side is `fieldControl` with
 * `focusParts`: the inputs own the Field's focus, through `fieldScope()`.
 */
export const otpFieldPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'otp-field',
  options: otpFieldOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      input: 'input',
      parts: ['slot'],
      focusParts: true,
      ariaLabelWins: false,
      value: getOTPFieldValue,
      labelable: () => 'slot',
    }),
    hiddenCapability,
  ],
  state: otpFieldState,
  api: (context): OTPFieldApi => {
    const { instance } = context
    let runtime = runtimes.get(instance)
    if (!runtime) runtimes.set(instance, (runtime = createOTPFieldRuntime(context as never)))
    const kept = runtime
    context.own(() => release(instance, kept))
    return runtime.api
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'group',
        id: () => undefined,
        'aria-invalid': () => undefined,
        'data-filled': (state, options) => on(getOTPFieldValue(state, options) !== ''),
        ...sharedAttrs,
      },
      bind: (el, part) => part.api.attachRoot(el, part),
      state: rootState,
    }),
    slot: slot({
      props: slotProps,
      attrs: {
        id: (state, options, props) => getOTPInputId(baseId(state, options), indexOf(props)),
        value: (state, options, props) => {
          const { composing } = state
          return composing?.index === indexOf(props)
            ? composing.value
            : slotValueOf(state, options, props)
        },
        type: (_, options) => (options.mask ? 'password' : 'text'),
        inputmode: (_, options) => configOf(options).inputMode,
        autocomplete: (_, options, props) => (indexOf(props) === 0 ? options.autoComplete : 'off'),
        // Camel-cased, the only spelling React knows; an HTML attribute's name ignores case.
        autoCorrect: 'off',
        spellCheck: 'false',
        enterkeyhint: (_, options, props) =>
          indexOf(props) === options.length - 1 ? 'done' : 'next',
        // Only the first slot: a password manager's bubble would show after later inputs.
        maxlength: (_, options, props) =>
          indexOf(props) === 0 && options.validationType !== 'none'
            ? String(options.length)
            : undefined,
        tabindex: (state, options, props) =>
          activeIndexOf(state, options) === indexOf(props) ? '0' : '-1',
        disabled: (state, options) => on(isDisabled(state, options)),
        form: (_, options) => options.form,
        pattern: (_, options) => configOf(options).pattern,
        readonly: (_, options) => on(options.readOnly),
        required: (_, options) => on(options.required),
        'aria-labelledby': ref(
          'fieldLabel',
          undefined,
          (_: unknown, options: OTPFieldOptions, props: SlotFlags) =>
            options.renderer?.labelledBy == null &&
            (indexOf(props) === 0 || props['aria-label'] == null),
        ),
        'aria-invalid': (state, options) =>
          state.field.valid === false && !isDisabled(state, options) ? 'true' : undefined,
        'aria-label': (_, __, props) => (indexOf(props) === 0 ? undefined : props['aria-label']),
        'data-filled': (state, options, props) => on(slotValueOf(state, options, props) !== ''),
        'data-length': (_, options) => String(options.length),
        ...sharedAttrs,
      },
      on: {
        mousedown: slotHandler,
        focus: slotHandler,
        blur: slotHandler,
        compositionstart: slotHandler,
        compositionend: slotHandler,
        input: slotHandler,
        change: slotHandler,
        keydown: slotHandler,
        paste: slotHandler,
      },
      bind: (el, part) => part.api.attachSlot(el as HTMLInputElement, part),
      state: (state, options, props) => ({
        ...rootState(state, options),
        ...getOTPInputStateParts(slotValueOf(state, options, props), indexOf(props)),
      }),
    }),
    input: slot({
      attrs: {
        type: 'text',
        id: (state, options) => {
          const id = baseId(state, options)
          return id && nameOf(state, options) == null ? `${id}-hidden-input` : undefined
        },
        form: (_, options) => options.form,
        name: nameOf,
        value: (state, options) => getOTPFieldValue(state, options),
        autocomplete: (_, options) => options.autoComplete,
        inputmode: (_, options) => configOf(options).inputMode,
        minlength: (_, options) => String(options.length),
        maxlength: (_, options) =>
          options.validationType === 'none' ? undefined : String(options.length),
        pattern: (_, options) => configOf(options).hiddenInputPattern,
        disabled: (state, options) => on(isDisabled(state, options)),
        readonly: (_, options) => on(options.readOnly),
        required: (_, options) => on(options.required),
        'aria-hidden': 'true',
        tabindex: '-1',
        style: (state, options) => hiddenInputStyle(Boolean(nameOf(state, options))),
      },
      on: {
        focus: hiddenHandler,
        input: hiddenHandler,
        change: hiddenHandler,
        invalid: hiddenHandler,
      },
      present: (_, options) => hasValidOTPLength(options.length),
      bind: (el, part) => part.api.attachHidden(el as HTMLInputElement),
    }),
    // `fieldControl`'s reference target, which renders no part: named here for the inputs' `ref`.
    fieldLabel: slot({ present: () => false }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const otpFieldTags = { root: 'div', slot: 'input' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const otpFieldDocs = {
  component: 'OTPField',
  source: 'packages/ui-dom/src/otp-field.ts',
  parts: {
    Input: {
      slot: 'input',
      export: 'OTPFieldInput',
      description: 'An individual OTP character input.\nRenders an `<input>` element.',
      attributes: {
        'data-complete': 'Present when all slots are filled.',
        'data-filled': 'Present when the input contains a character.',
        'data-disabled': 'Present when the OTP field is disabled.',
        'data-readonly': 'Present when the OTP field is readonly.',
        'data-required': 'Present when the OTP field is required.',
        'data-valid':
          'Present when the OTP field is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the OTP field is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the OTP field has been touched (when wrapped in Field.Root).',
        'data-dirty':
          "Present when the OTP field's value has changed (when wrapped in Field.Root).",
        'data-focused': 'Present when any OTP field input is focused.',
      },
      helper: [
        'data-complete',
        'data-filled',
        'data-disabled',
        'data-readonly',
        'data-required',
        'data-valid',
        'data-invalid',
        'data-touched',
        'data-dirty',
        'data-focused',
      ],
      accepted: ['aria-label', 'aria-labelledby'],
      props: {
        render: {
          type: 'React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<React.DetailedHTMLProps<React.InputHTMLAttributes<HTMLInputElement>, HTMLInputElement>, OTPFieldInputState>',
        },
      },
    },
    Root: {
      slot: 'root',
      export: 'OTPFieldRoot',
      description:
        'Groups all OTP field parts and manages their state.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-complete': 'Present when all slots are filled.',
        'data-disabled': 'Present when the OTP field is disabled.',
        'data-readonly': 'Present when the OTP field is readonly.',
        'data-required': 'Present when the OTP field is required.',
        'data-valid':
          'Present when the OTP field is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the OTP field is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the OTP field has been touched (when wrapped in Field.Root).',
        'data-dirty':
          "Present when the OTP field's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the OTP field contains at least one character.',
        'data-focused': 'Present when one of the OTP field inputs is focused.',
      },
      accepted: ['aria-describedby', 'aria-labelledby'],
      props: {
        defaultValue: {
          type: 'string',
          default: null,
          description: 'The uncontrolled OTP value when the component is initially rendered.',
        },
        value: {
          type: 'string',
        },
        onValueChange: {
          type: '((value: string, eventDetails: OTPFieldRootChangeEventDetails) => void)',
          description:
            "Callback fired when the OTP value changes.\n\nThe `eventDetails.reason` indicates what triggered the change:\n- `'input-change'` for typing or autofill\n- `'input-clear'` when a character is removed by text input\n- `'input-paste'` for paste interactions\n- `'keyboard'` for keyboard interactions that change the value",
        },
        form: {
          description:
            "A string specifying the `form` element with which the hidden input is associated.\nThis string's value must match the id of a `form` element in the same document.",
        },
        inputMode: {
          type: '"search" | "text" | "none" | "tel" | "url" | "email" | "numeric" | "decimal"',
          description:
            'The virtual keyboard hint applied to the slot inputs and hidden validation input.\n\nBuilt-in validation modes provide sensible defaults, but you can override them when needed.',
        },
        length: {
          description:
            'The number of OTP input slots.\nRequired so the root can clamp values, detect completion, and generate\nconsistent validation markup before all slots hydrate.',
        },
        mask: {
          description:
            'Whether the slot inputs should mask entered characters.\nPass `type` directly to individual `<OTPField.Input>` parts to use a custom\ninput type.',
        },
        normalizeValue: {
          type: '((value: string) => string)',
          description:
            'Function that normalizes the OTP value after whitespace and `validationType` filtering.\nIt runs whenever OTP Field normalizes a value, including initial/default values, controlled\nvalues, and user edits.\n\nThe returned value is filtered by `validationType` again, then clamped to `length`.\nIt should be idempotent because OTP Field may normalize the same value more than once while\nhandling edits, storing state, and rendering controlled or uncontrolled values. Non-idempotent\nnormalizers can compound across those normalization passes. Characters rejected while\nnormalizing typed or pasted text are reported through `onValueInvalid`.',
        },
        onValueComplete: {
          type: '((value: string, eventDetails: OTPFieldRootCompleteEventDetails) => void)',
          description:
            'Callback function that is fired when the OTP value becomes complete, or when a complete value\nis pasted while the OTP is already complete.\n\nWhen the value changes, it runs later than `onValueChange`, after the internal value update is\napplied. If a complete pasted value matches the current value, `onValueChange` does not fire.\n\nIf `autoSubmit` is enabled, it runs immediately before the owning form is submitted.',
        },
        onValueInvalid: {
          type: '((value: string, eventDetails: OTPFieldRootInvalidEventDetails) => void)',
          description:
            'Callback fired when entered text contains characters that are rejected by validation or\nnormalization before the OTP value updates.\n\nThe `value` argument is the attempted user-entered string before normalization.',
        },
        validationType: {
          type: 'OTPValidationType',
        },
        id: {
          description:
            'The id of the first input element.\nSubsequent inputs derive their ids from it (`{id}-2`, `{id}-3`, and so on).',
        },
      },
    },
    Separator: {
      export: 'Separator',
      description: 'A separator element accessible to screen readers.\nRenders a `<div>` element.',
      attributes: {
        'data-orientation': 'Indicates the orientation of the separator.',
      },
      props: {
        orientation: {
          type: 'Orientation',
          default: "'horizontal'",
          required: false,
          description: 'The orientation of the separator.',
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const otpFieldSamples = {
  value: ['', '12', '1234'],
  defaultValue: [undefined, '12'],
  name: [undefined, 'code'],
}

export const otpFieldTree: PartTree = {
  component: 'OTPField',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Code'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        children: [{ part: 'Input', repeat: 'length' }],
      },
      { part: 'Field.Description', children: ['Sent by text'] },
    ],
  },
}
