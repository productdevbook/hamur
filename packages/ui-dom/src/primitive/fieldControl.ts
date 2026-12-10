import { createFieldFocusTracker, getAriaLabelledBy } from '@hamur/ui-core'
import type { AnyInstance, FieldControlRegistration } from '@hamur/ui-core'
import type { FieldState } from '@hamur/ui-core/primitive/index'
import { Timeout } from '../popups/timeout'

/** A Field as the control reads it (its renderer's context). */
export interface FieldLike {
  readonly disabled: boolean | undefined
  readonly name: string | undefined
  readonly state: Omit<FieldState, 'disabled' | 'name' | 'id' | 'controlId'>
  readonly validityData: { readonly initialValue: unknown }
  readonly validationMode: string
  readonly focusOwnerRef: { current: unknown }
  readonly validation: {
    change(value: unknown): void
    commit(value: unknown): void
    registerInput?(element: HTMLInputElement, registration: InputRegistration): (() => void) | void
    readonly inputRef?: { current: unknown } | undefined
  }
  shouldValidateOnChange?(): boolean
  registerFieldControl(source: symbol, registration: FieldControlRegistration | undefined): void
  setFocused(focused: boolean): void
  setFilled(filled: boolean): void
  setDirty(dirty: boolean): void
  setTouched(touched: boolean): void
}

/** A hidden input as the Field's validation registers it (`fieldControl`'s `registration`). */
export interface InputRegistration {
  readonly controlRef: { readonly current: HTMLElement | null }
  readonly value: string | undefined
}

/** The labelable scope as the control reads it; `registerControlId` absent outside one. */
export interface LabelableLike {
  readonly controlId: string | null | undefined
  readonly labelId: string | undefined
  readonly registerControlId: ((source: symbol, id: string | null | undefined) => void) | undefined
  resetControlId(): void
  getDescriptionProps(props: object): { 'aria-describedby'?: string | undefined }
}

/** What a control's root read in its render. */
export interface FieldControlInput {
  /** The control's value (`fieldControl.value`). */
  readonly value: unknown
  /** The base of the ids the control generates. */
  readonly id: string
  /** The root's `id`, `name` and `disabled` options. */
  readonly controlId: string | undefined
  readonly name: string | undefined
  readonly disabled: unknown
  /** The author's `aria-labelledby` and `aria-label`. */
  readonly labelledBy: string | undefined
  readonly ariaLabel: string | undefined
  readonly field: FieldLike
  readonly labelable: LabelableLike
  readonly form: {
    clearErrors(name: string | undefined): void
    /** The Form's element and submit count: Enter in one of its inputs submits it. */
    readonly elementRef?: { readonly current: unknown } | undefined
    readonly submitCountRef?: { readonly current: number } | undefined
  }
}

/** What a commit gives the link: the input and what the render derived from it. */
export interface FieldControlParams extends FieldControlInput {
  readonly fieldState: FieldState
  readonly isDisabled: boolean
  readonly defaultControlId: string
  /** The author's `aria-labelledby`, else the field label's id. */
  readonly named: string | undefined
  /** Whether a `<label>` of the hidden input names the control (none of the above applies). */
  readonly findLabel: boolean
  /** The id a found `<label>` without one gets. */
  readonly generatedLabelId: string
  readonly describedBy: string | undefined
  /** Whether a group is the Field's control (`fieldControl`'s `grouped`). */
  readonly grouped: boolean
  /** Whether the control owns its labelable scope's control id. */
  readonly owns: boolean
}

type Reference = 'fieldLabel' | 'fieldDescription'
type ControlState = { controlElement?: HTMLElement; inputElement?: HTMLInputElement }
type FieldControlCapability = {
  slot: string
  value: (state: unknown, options: unknown) => unknown
  labelable: (options: unknown) => string
  nativeValue?: string
  ariaLabelWins: boolean
  grouped?: (state: unknown) => boolean
  groupBlur?: (state: unknown) => boolean
  disabled?: (state: unknown, options: unknown) => boolean
  ownsControlId?: (state: unknown, scope: unknown) => boolean
  registration?: (state: unknown, options: unknown) => { value: string | undefined } | undefined
  idOnRoot?: boolean
  focusParts?: boolean
  filled?: boolean | ((value: unknown) => boolean)
  defaultControlId?: (id: string) => string
}

/**
 * Whether a field's value differs from its initial one; arrays (a range slider's) by their items,
 * an empty (`null`) value (NumberField's) to the initial value as it is.
 */
export function isFieldValueDirty(value: unknown, initial: unknown) {
  if (Array.isArray(value) && Array.isArray(initial)) {
    return value.length !== initial.length || value.some((item, index) => item !== initial[index])
  }
  return value !== (value === null ? initial : (initial ?? ''))
}

/** What a native control's events read of its Field and Form. */
export interface NativeControlScope {
  readonly field: FieldLike
  readonly form: FieldControlInput['form']
}

/** What Enter reads: the Field's touch and commit, the Form's element and submit count. */
export interface FieldEnterScope {
  readonly field: {
    setTouched(touched: boolean): void
    readonly validation: { commit(value: unknown): void }
  }
  readonly form: {
    readonly elementRef?: { readonly current: unknown } | undefined
    readonly submitCountRef?: { readonly current: number } | undefined
  }
}

/**
 * Enter in an `<input>` touches the field and validates it, after the Form's implicit submission
 * when the input submits the Form (which validates it itself).
 */
export class FieldEnter {
  private readonly timeout = new Timeout()

  readonly clear = () => this.timeout.clear()

  keydown(
    input: HTMLInputElement | null | undefined,
    scope: FieldEnterScope | undefined,
    event: { key: string; defaultPrevented: boolean },
  ) {
    if (!scope || !input || input.tagName !== 'INPUT' || event.key !== 'Enter') return
    const { field, form } = scope
    field.setTouched(true)
    const submits = input.form && input.form === form.elementRef?.current
    if (!submits || event.defaultPrevented || !form.submitCountRef) {
      field.validation.commit(input.value)
      return
    }
    const count = form.submitCountRef.current
    this.timeout.start(0, () => {
      if (form.submitCountRef!.current === count) field.validation.commit(input.value)
    })
  }
}

/**
 * A native control's (Input's) events for a renderer, after the author's handlers: its `input`
 * (`changed`), its Enter (`keydown`) and its `blur` commit (`blurred`). `scope` is the Field and
 * Form the renderer read; the name and the controlled value are the instance's options. With
 * `revert`, a controlled value the author did not take is written back to the element once the
 * renderer's pending updates ran (a renderer whose element the framework does not control).
 */
export class NativeControl {
  private readonly enter = new FieldEnter()

  constructor(
    private readonly instance: AnyInstance,
    private readonly scope: NativeControlScope | (() => NativeControlScope | undefined),
    private readonly revert = false,
  ) {
    instance.own(this.enter.clear)
  }

  private get input() {
    return (this.instance.state as ControlState).inputElement
  }

  /** The element's current value: what the Field validates and submits while uncontrolled. */
  readonly getValue = () => this.input?.value

  /**
   * `on<Key>Change`, then, while uncontrolled, the dirty and filled state and the change
   * validation, skipped when the event's default was prevented or the change canceled. A
   * controlled value reaches the Field through the renderer's value tracking.
   */
  readonly changed = (event: Event) => {
    const { input, instance } = this
    const scope = this.resolve()
    const api = instance.api as { changeValue?(value: string, event: Event): boolean }
    if (!scope || !input || !api.changeValue) return
    const value = input.value
    const written = api.changeValue(value, event)
    const { value: controlled, name } = instance.options as { value?: unknown; name?: string }
    if (controlled !== undefined) {
      if (this.revert) queueMicrotask(() => this.restore(input))
      return
    }
    const { field, form } = scope
    field.setDirty(value !== (field.validityData.initialValue ?? ''))
    field.setFilled(value !== '')
    if (!event.defaultPrevented && written) {
      form.clearErrors(field.name ?? name)
      field.validation.change(value)
    }
  }

  /** Enter in an `<input>`: see `FieldEnter`. */
  readonly keydown = (event: { key: string; defaultPrevented: boolean }) => {
    const scope = this.resolve()
    this.enter.keydown(this.input, scope, event)
  }

  /** The `onBlur` mode's commit of the element's value. */
  blurred() {
    const { input } = this
    const scope = this.resolve()
    if (!scope || !input) return
    const { field } = scope
    const value = input.value
    field.validation.commit(value)
    if ((this.instance.options as { value?: unknown }).value === undefined) return
    // A controlled blur handler can normalize the value first; a rewrite back to the initial
    // value is a reset, which would only surface `valueMissing`.
    queueMicrotask(() => {
      const next = input.value
      if (next !== value && next !== (field.validityData.initialValue ?? '')) {
        field.validation.commit(next)
      }
    })
  }

  /**
   * The props a renderer adds to the element: its event handlers, each made by `chain(name, run)`
   * (the author's handler first), and, while controlled, the live `value` of the root's `options`
   * (an attribute that changes with it must not write a stale one back over the user's text).
   */
  props(
    chain: (name: string, run: (event: any) => void) => (event: any) => void,
    options: { readonly value?: unknown },
  ) {
    const props = {
      onInput: chain('onInput', this.changed),
      onKeyDown: chain('onKeyDown', this.keydown),
    }
    if ((this.instance.options as { value?: unknown }).value === undefined) return props
    return Object.defineProperty(props, 'value', { enumerable: true, get: () => options.value })
  }

  private resolve() {
    return typeof this.scope === 'function' ? this.scope() : this.scope
  }

  private restore(input: HTMLInputElement) {
    const { fieldControl } = this.instance.primitive.capabilities as Record<string, any>
    const shown = fieldControl.value(this.instance.state, this.instance.options) as unknown
    if (typeof shown === 'string' && input.value !== shown) input.value = shown
  }
}

const UNSET = {}

/**
 * A control's side of its Field (the `fieldControl` and `hiddenInput` capabilities), for a renderer
 * whose root reads its Field, form and labelable contexts in render (`prepare`, `write`) and gives
 * the link what it read once per commit (`sync`): the focus it owns, the control's registration
 * with the field and its id with the labelable scope, the filled and dirty state and the change
 * validation, the label found around the hidden input, and the ids of the `fieldLabel` and
 * `fieldDescription` references. Each step runs when what it read changed since the last commit,
 * as an effect with that dependency list did; `dispose()` runs on the instance's `destroy()` and
 * undoes the registrations.
 */
export class FieldControlLink {
  /** The id of the `<label>` found in the last commit. */
  private fallback: string | undefined
  private params: FieldControlParams | undefined
  private last: FieldControlParams | undefined
  private value: unknown = UNSET
  private track: ((focused: boolean) => void) | undefined
  private hadExplicitId = false
  private controlIdRegistered = false
  private readonly released: Partial<Record<Reference, [string | undefined, () => void]>> = {}
  private readonly source = Symbol()
  private readonly controlSource = Symbol()
  private readonly controlRef: { readonly current: HTMLElement | null }
  private readonly native: NativeControl
  private registered: [unknown[], (() => void) | void] | undefined

  constructor(private readonly instance: AnyInstance) {
    this.native = new NativeControl(instance, () => this.params)
    this.controlRef = {
      get current() {
        return (instance.state as ControlState).controlElement ?? null
      },
    }
  }

  private get capability() {
    return (this.instance.primitive.capabilities as Record<string, any>)
      .fieldControl as FieldControlCapability
  }

  private get input() {
    return (this.instance.state as ControlState).inputElement
  }

  /** What the render derives from its input. */
  prepare(input: FieldControlInput): FieldControlParams {
    const { field, labelable, id } = input
    const fieldControl = this.capability
    const defaultControlId = fieldControl.defaultControlId?.(id) ?? `${id}-control`
    const { state } = this.instance
    const owns = fieldControl.ownsControlId?.(state, labelable.registerControlId) ?? true
    const controlId =
      (owns ? labelable.controlId : undefined) ??
      (fieldControl.idOnRoot ? undefined : input.controlId) ??
      defaultControlId
    // A label of the hidden input names the control when the input is the labelable element.
    const fromInput = fieldControl.labelable(this.instance.options) !== fieldControl.slot
    const hasAriaLabel = fieldControl.ariaLabelWins && Boolean(input.ariaLabel?.trim())
    return {
      ...input,
      fieldState: fieldStateOf(field, id, controlId),
      isDisabled: Boolean(
        field.disabled || input.disabled || fieldControl.disabled?.(state, this.instance.options),
      ),
      defaultControlId,
      named: input.labelledBy ?? (hasAriaLabel ? undefined : labelable.labelId),
      findLabel: fromInput && !(input.labelledBy || labelable.labelId || hasAriaLabel),
      generatedLabelId: fromInput ? `${controlId}-label` : `${id}-label`,
      describedBy: labelable.getDescriptionProps({})['aria-describedby'],
      grouped: fieldControl.grouped?.(state) ?? false,
      owns,
    }
  }

  /** The render's writes into the instance: the field's state and the references' ids. */
  write(params: FieldControlParams) {
    const { instance } = this
    instance.api.setField(params.fieldState, params.field, params.form)
    instance.part('fieldLabel' as never).register(params.named ?? this.fallback)
    instance.part('fieldDescription' as never).register(params.describedBy)
  }

  sync(next: FieldControlParams) {
    const last = this.last
    if (!last) this.instance.own(() => this.dispose())
    this.params = next
    this.last = next
    const changed = (...keys: (keyof FieldControlParams)[]) =>
      !last || keys.some((key) => !Object.is(last[key], next[key]))
    const { field, labelable } = next
    const was = last?.field
    const state = this.instance.state as ControlState

    if (changed('isDisabled')) {
      if (last) this.focused(false)
      const element = state.controlElement
      if (element && (element.getRootNode() as Document).activeElement === element) {
        this.focused(true)
      }
    }
    if (
      changed('controlId', 'defaultControlId', 'owns') ||
      last?.labelable.registerControlId !== labelable.registerControlId ||
      last?.labelable.resetControlId !== labelable.resetControlId
    ) {
      this.syncControlId(next)
    }
    if (was && was.registerFieldControl !== field.registerFieldControl) {
      was.registerFieldControl(this.source, undefined)
    }
    const native = this.capability.nativeValue !== undefined
    if (
      changed('isDisabled', 'name', 'value', 'grouped') ||
      was?.registerFieldControl !== field.registerFieldControl
    ) {
      const { controlRef, source } = this
      const { id } = next.fieldState
      const getValue = native ? this.native.getValue : undefined
      field.registerFieldControl(
        source,
        next.isDisabled || next.grouped
          ? undefined
          : { controlRef, id, name: next.name, value: next.value, getValue },
      )
    }
    // A native control's filled state is its element's value while uncontrolled.
    const shown = native ? (next.value ?? this.input?.value) : next.value
    const { filled } = this.capability
    // A grouped control's filled and dirty state and change validation are its group's.
    if (
      !next.grouped &&
      filled !== false &&
      (native ? shown !== undefined : changed('value') || was?.setFilled !== field.setFilled)
    ) {
      field.setFilled(
        native ? shown !== '' : typeof filled === 'function' ? filled(shown) : Boolean(shown),
      )
    }
    if (
      !next.grouped &&
      this.value !== UNSET &&
      this.value !== next.value &&
      !(native && next.value === undefined)
    ) {
      fieldValueChanged(this.instance, next, next.name, next.value)
    }
    this.value = next.value
    if (next.grouped && this.capability.groupBlur) this.syncGroupBlur(next, was)
    this.registerInput(field)
    // Every commit: a `<label>` can be mounted or removed with no input of this root changing.
    this.fallback = next.findLabel
      ? getAriaLabelledBy(state.inputElement, next.generatedLabelId)
      : undefined
    this.register('fieldLabel', next.named ?? this.fallback)
    this.register('fieldDescription', next.describedBy)
  }

  /** The control's `focus`: the field is focused while the control owns it. */
  focused(focused: boolean) {
    const field = this.params?.field
    if (!field || this.capability.focusParts) return
    this.track ??= createFieldFocusTracker(
      () => this.params?.isDisabled,
      field.focusOwnerRef,
      field.setFocused,
    )
    this.track(focused)
  }

  /** The control's `blur`: touched, unfocused, and validated in the `onBlur` mode. */
  blurred() {
    const { params } = this
    const { groupBlur } = this.capability
    if (params?.grouped && groupBlur) {
      if (!groupBlur(this.instance.state)) this.focused(false)
      return
    }
    if (!params || !this.input || params.isDisabled || this.capability.focusParts) return
    params.field.setTouched(true)
    this.focused(false)
    if (params.field.validationMode !== 'onBlur') return
    if (this.capability.nativeValue === undefined) {
      params.field.validation.commit(
        this.capability.value(this.instance.state, this.instance.options),
      )
    } else {
      this.native.blurred()
    }
  }

  /** A native control's `input`, after the author's handler (`NativeControl.changed`). */
  changed(event: Event) {
    this.native.changed(event)
  }

  /** A native control's `keydown` (`NativeControl.keydown`). */
  keydown(event: { key: string; defaultPrevented: boolean }) {
    this.native.keydown(event)
  }

  /** `groupBlur`'s Field side: filled when the value holds as it mounts, no input ref. */
  private syncGroupBlur(next: FieldControlParams, was: FieldLike | undefined) {
    const { field } = next
    if (was?.setFilled !== field.setFilled && next.value) field.setFilled(true)
    const ref = field.validation.inputRef
    if (ref && this.input && ref.current === this.input) ref.current = null
  }

  private registerInput(field: FieldLike) {
    const registration = this.capability.registration?.(this.instance.state, this.instance.options)
    const input = this.input
    const register = field.validation.registerInput
    const key = [input, registration?.value, register, registration !== undefined]
    if (this.registered?.[0].every((part, index) => Object.is(part, key[index]))) return
    this.registered?.[1]?.()
    this.registered = [
      key,
      registration && input
        ? field.validation.registerInput?.(input, {
            controlRef: this.controlRef,
            value: registration.value,
          })
        : undefined,
    ]
  }

  dispose() {
    const params = this.params
    if (!params || !this.last) return
    this.focused(false)
    this.registered?.[1]?.()
    this.registered = undefined
    this.unregisterControlId()
    params.field.registerFieldControl(this.source, undefined)
    for (const reference of ['fieldLabel', 'fieldDescription'] as const) {
      this.released[reference]?.[1]()
      this.released[reference] = undefined
    }
    this.last = undefined
  }

  private syncControlId({ labelable, controlId, defaultControlId, owns }: FieldControlParams) {
    if (!labelable.registerControlId || !owns) {
      this.unregisterControlId()
      return
    }
    let id: string | null | undefined
    if (controlId !== undefined) {
      this.hadExplicitId = true
      id = controlId
    } else if (this.hadExplicitId) {
      id = defaultControlId
    } else {
      // An id-less replacement claims the scope's fallback, so an explicit id is not retained.
      labelable.resetControlId()
      return
    }
    this.controlIdRegistered = true
    labelable.registerControlId(this.controlSource, id)
  }

  private unregisterControlId() {
    const register = this.params?.labelable.registerControlId
    if (this.controlIdRegistered && register) {
      this.controlIdRegistered = false
      register(this.controlSource, undefined)
    }
  }

  private register(reference: Reference, id: string | undefined) {
    const current = this.released[reference]
    if (current && current[0] === id) return
    current?.[1]()
    this.released[reference] = [id, this.instance.part(reference as never).register(id)]
  }
}

/**
 * A control's value changed: the Form's errors for the field clear, the Field is dirty when the
 * value differs from its initial one, and the change validates, unless a blur validated it
 * already (`holdFieldChange`, NumberField's input) and the Field does not validate on change.
 */
export function fieldValueChanged(
  instance: AnyInstance,
  { field, form }: NativeControlScope,
  name: string | undefined,
  value: unknown,
) {
  form.clearErrors(field.name ?? name)
  field.setDirty(isFieldValueDirty(value, field.validityData.initialValue))
  const api = instance.api as { fieldChangeHeld(): boolean; holdFieldChange(held: boolean): void }
  if (api.fieldChangeHeld() && !field.shouldValidateOnChange?.()) api.holdFieldChange(false)
  else field.validation.change(value)
}

/** Whether a value fills the Field: `filled` as a function decides it, else the value or the element's text. */
export function isFieldFilled(
  filled: boolean | ((value: unknown) => boolean) | undefined,
  value: unknown,
  text?: string,
) {
  return typeof filled === 'function' ? filled(value) : Boolean(value ?? text)
}

/** The Field's state as a control's instance carries it (`setField`). */
export function fieldStateOf(
  field: FieldLike,
  id: string,
  controlId: string | undefined,
): FieldState {
  return {
    disabled: Boolean(field.disabled),
    name: field.name,
    touched: field.state.touched,
    dirty: field.state.dirty,
    valid: field.state.valid,
    filled: field.state.filled,
    focused: field.state.focused,
    id,
    controlId,
  }
}
