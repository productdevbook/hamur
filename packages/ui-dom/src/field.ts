import type { PartTree } from '@hamur/ui-core/primitive/index'
import { AnimationFrame } from '@hamur/ui-utils/useAnimationFrame'
import {
  DEFAULT_VALIDITY_STATE,
  FieldRegistry,
  FieldValidation,
  getCombinedFieldValidityData,
  getFormError,
  getValidationProps,
  hasFormError,
  onFormReset,
} from '@hamur/ui-core'
import type {
  FieldControlRegistration,
  FieldRootState,
  FieldValidate,
  FieldValidityData,
  FormContextValue,
  FormValidationMode,
  Ref,
  RegisteredInput,
  RegisteredInputs,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Context, PartContext } from '@hamur/ui-core/primitive/index'
import { handleLabelInteraction, warnOnLabelMismatch } from './label'

type Update<T> = T | ((current: T) => T)
type Props = Record<string, unknown>

/**
 * The labelable scope a Field part sits in (each renderer's labelable context): the Field's own,
 * or a Field.Item's.
 */
export interface FieldScope {
  readonly controlId: string | null | undefined
  readonly labelId: string | undefined
  /** The name the renderer's users know a label's association by (`for` by default in the warning, `htmlFor` in React). */
  readonly forAttribute?: string | undefined
  setLabelId(update: Update<string | undefined>): void
  setMessageIds(update: (ids: string[]) => string[]): void
  getDescriptionProps(props: Props): Props
}

export type FieldTransitionStatus = 'starting' | 'ending' | 'idle' | undefined

/** What a control reads of its Field's validation (`validation` of the Field context). */
export interface FieldValidationValue {
  getValidationProps(disabled: boolean, props?: Props): Props
  readonly inputRef: Ref<HTMLInputElement | null>
  readonly registeredInputs: RegisteredInputs
  registerInput(element: HTMLInputElement, registration: RegisteredInput): () => void
  getInputControl(): HTMLElement | null
  commit(value: unknown): Promise<void>
  change(value: unknown, cancelPending?: boolean): void
}

/** The Field as its controls read it: each renderer's Field context, today's shape. */
export interface FieldContextValue {
  readonly invalid: boolean | undefined
  readonly name: string | undefined
  readonly validityData: FieldValidityData
  setValidityData(update: Update<FieldValidityData>): void
  readonly disabled: boolean | undefined
  setTouched(update: Update<boolean>): void
  setDirty(update: Update<boolean>): void
  setFilled(update: Update<boolean>): void
  setFocused(update: Update<boolean>): void
  readonly focusOwnerRef: Ref<unknown>
  readonly validationMode: FormValidationMode
  shouldValidateOnChange(): boolean
  readonly state: FieldRootState
  registerFieldControl(source: symbol, registration: FieldControlRegistration | undefined): void
  readonly validation: FieldValidationValue
}

/** What `Field.Validity`'s children receive. */
export interface FieldValidityValue extends Omit<FieldValidityData, 'state'> {
  readonly state: FieldValidityData['state']
  readonly validity: FieldValidityData['state']
  readonly transitionStatus: FieldTransitionStatus
}

export interface FieldApi {
  /** The Field context of these state and options: the same object while they are equal. */
  context(state: unknown, options: unknown): FieldContextValue
  /** `Field.Validity`'s value: the same object while the validity and its transition are. */
  validity(state: unknown, options: unknown): FieldValidityValue
  /** `actionsRef`'s `validate`. */
  validate(): void
  /** Whether the root is disabled (a Field.Item's controls are, too). */
  isDisabled(state: unknown, options: unknown): boolean
  /**
   * The message a Field.Error with `match` shows: the error while it is rendered, else the last
   * one it showed under `key`, the Error's own (kept through its exit).
   */
  errorMessage(key: string, match: FieldErrorMatch): string | string[] | null | undefined
  attachRoot(part: PartContext): () => void
  attachLabel(el: Element, part: PartContext): () => void
  attachMessage(el: Element, part: PartContext, error: boolean): () => void
}

export type FieldErrorMatch = boolean | keyof ValidityState | undefined

const DEFAULT_VALIDITY_DATA: FieldValidityData = {
  state: DEFAULT_VALIDITY_STATE,
  error: '',
  errors: [],
  value: null,
  initialValue: null,
}

/** What a Field outside a Form has: a renderer's default Form context shares its registry. */
export const DEFAULT_FORM: FormContextValue = {
  errors: {},
  clearErrors() {},
  elementRef: { current: null },
  formRef: { current: { fields: new Map() } },
  validationMode: 'onSubmit',
  submitCountRef: { current: 0 },
}

const fieldOptions = /* @__PURE__ */ defineOptions({
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  validate: /* @__PURE__ */ opt.callback<FieldValidate>({
    doc: 'A function for custom validation.',
  }),
  validationMode: /* @__PURE__ */ opt.enum(['onSubmit', 'onBlur', 'onChange'] as const, {
    doc: 'Determines when the field should be validated.',
  }),
  validationDebounceTime: /* @__PURE__ */ opt.number({
    default: 0,
    doc: 'How long to wait between `validate` callbacks in the `onChange` mode, in milliseconds.',
  }),
  invalid: /* @__PURE__ */ opt.boolean({ doc: 'Whether the field is invalid.' }),
  dirty: /* @__PURE__ */ opt.boolean({ doc: "Whether the field's value has been changed." }),
  touched: /* @__PURE__ */ opt.boolean({ doc: 'Whether the field has been touched.' }),
  /** The renderer's Form context, its enclosing Fieldset's `disabled` and its own labelable scope. */
  form: /* @__PURE__ */ opt.value<FormContextValue>({ internal: true }),
  fieldsetDisabled: /* @__PURE__ */ opt.boolean({ internal: true }),
  labelable: /* @__PURE__ */ opt.value<FieldScope>({ internal: true }),
})

type FieldOptions = {
  disabled: boolean
  name?: string | undefined
  validate?: FieldValidate | undefined
  validationMode?: FormValidationMode | undefined
  validationDebounceTime: number
  invalid?: boolean | undefined
  dirty?: boolean | undefined
  touched?: boolean | undefined
  form?: FormContextValue | undefined
  fieldsetDisabled?: boolean | undefined
  labelable?: FieldScope | undefined
}

export interface FieldStateInit {
  touchedState: boolean
  dirtyState: boolean
  filled: boolean
  focused: boolean
  validityData: FieldValidityData
  registeredName: string | undefined
  /** `Field.Validity`'s transition: `starting` a frame after the field turns invalid, `ending` once valid. */
  validityTransition: FieldTransitionStatus
}

type S = FieldStateInit
type O = FieldOptions

const formOf = (options: O) => options.form ?? DEFAULT_FORM
const disabledOf = (options: O) => Boolean(options.fieldsetDisabled) || options.disabled
const nameOf = (state: S, options: O) => options.name ?? state.registeredName
const invalidOf = (state: S, options: O) =>
  options.invalid === true ||
  hasFormError(getFormError(formOf(options).errors, nameOf(state, options)))

/** The Field's state: what the root and every part give `render`, `className` and `style`. */
export function getFieldState(state: S, options: O): FieldRootState {
  const disabled = disabledOf(options)
  // App-controlled invalidity (the `invalid` option and Form errors) holds while disabled; the
  // computed validity is suppressed then, as `:disabled` takes no part in constraint validation.
  const valid = !invalidOf(state, options) && (disabled ? null : state.validityData.state.valid)
  return {
    disabled,
    touched: options.touched ?? state.touchedState,
    dirty: options.dirty ?? state.dirtyState,
    valid,
    filled: state.filled,
    focused: state.focused,
  }
}

/** Whether a Field.Error with `match` renders. */
export function isFieldErrorRendered(state: S, options: O, match: FieldErrorMatch) {
  if (match === true) return true
  if (disabledOf(options)) return false
  if (typeof match === 'string') return Boolean(state.validityData.state[match])
  return (
    hasFormError(getFormError(formOf(options).errors, nameOf(state, options))) ||
    state.validityData.state.valid === false
  )
}

function getFieldError(state: S, options: O, match: FieldErrorMatch) {
  const formError = getFormError(formOf(options).errors, nameOf(state, options))
  if (typeof match !== 'string' && hasFormError(formError)) return formError
  const { validityData } = state
  return validityData.errors.length > 1 ? validityData.errors : validityData.error
}

const on = (value: unknown) => (value ? '' : undefined)

/** The Field's data attributes, in today's order, for a state. */
const fieldAttrs = (state: (s: S, o: O, p: any) => FieldRootState) => ({
  'data-disabled': (s: S, o: O, p: any) => on(state(s, o, p).disabled),
  'data-touched': (s: S, o: O, p: any) => on(state(s, o, p).touched),
  'data-dirty': (s: S, o: O, p: any) => on(state(s, o, p).dirty),
  'data-valid': (s: S, o: O, p: any) => on(state(s, o, p).valid === true),
  'data-invalid': (s: S, o: O, p: any) => on(state(s, o, p).valid === false),
  'data-filled': (s: S, o: O, p: any) => on(state(s, o, p).filled),
  'data-focused': (s: S, o: O, p: any) => on(state(s, o, p).focused),
})

const rootState = (s: S, o: O) => getFieldState(s, o)
const itemState = (s: S, o: O, p: { itemDisabled?: boolean; disabled?: boolean }) => {
  const field = getFieldState(s, o)
  return p.itemDisabled || p.disabled ? { ...field, disabled: true } : field
}

const validationModeOf = (o: O) => o.validationMode ?? formOf(o).validationMode

interface FieldRuntime {
  api: FieldApi
  destroy(): void
}

const runtimes = new WeakMap<AnyInstance, FieldRuntime>()

function createFieldRuntime(context: Context<typeof fieldOptions, FieldStateInit>): FieldRuntime {
  const { instance } = context
  const state = () => context.state as unknown as S
  const options = () => context.options as unknown as O
  const set = <K extends keyof S>(key: K, update: Update<S[K]>) =>
    context.set(
      key as never,
      (typeof update === 'function'
        ? (update as (c: S[K]) => S[K])(state()[key])
        : update) as never,
    )

  let markedDirty = Boolean(options().dirty)
  let dirtyOption = options().dirty
  const markedDirtyRef: Ref<boolean> = {
    get current() {
      const { dirty } = options()
      if (dirty !== dirtyOption) {
        dirtyOption = dirty
        if (dirty !== undefined) markedDirty = dirty
      }
      return markedDirty
    },
    set current(value) {
      markedDirty = value
    },
  }
  const registeredFieldIdRef: Ref<string | undefined> = { current: undefined }
  const focusOwnerRef: Ref<unknown> = { current: undefined }
  const shouldValidateOnChange = () => {
    const mode = validationModeOf(options())
    return (
      mode === 'onChange' || (mode === 'onSubmit' && formOf(options()).submitCountRef.current > 0)
    )
  }
  const setValidityData = (update: Update<FieldValidityData>) => set('validityData', update)
  const validator = new FieldValidation(() => {
    const o = options()
    const form = formOf(o)
    return {
      formElement: form.elementRef.current,
      form: form.formRef.current,
      // A save can move the baseline while an async `validate` runs.
      setValidityData: (next) => setValidityData(({ initialValue }) => ({ ...next, initialValue })),
      validate: o.validate ?? (() => null),
      validityData: state().validityData,
      validationDebounceTime: o.validationDebounceTime,
      invalid: invalidOf(state(), o),
      markedDirtyRef,
      state: getFieldState(state(), o),
      shouldValidateOnChange,
      validationMode: validationModeOf(o),
      registeredFieldIdRef,
      controlId: o.labelable?.controlId,
    }
  })
  const registry = new FieldRegistry(() => ({
    form: formOf(options()).formRef.current,
    change: validator.change,
    commit: validator.commit,
    invalid: invalidOf(state(), options()),
    markedDirtyRef,
    name: options().name,
    setRegisteredFieldName: (name) => set('registeredName', name),
    registeredFieldIdRef,
    setInitialValue: (initialValue) =>
      setValidityData((prev) =>
        prev.initialValue === initialValue ? prev : { ...prev, initialValue },
      ),
    setDirty: (dirty) => setters.setDirty(dirty),
    validityData: state().validityData,
  }))

  const setters = {
    setTouched: (update: Update<boolean>) => {
      if (options().touched === undefined) set('touchedState', update)
    },
    setDirty: (update: Update<boolean>) => {
      if (options().dirty !== undefined) return
      const value = typeof update === 'function' ? update(state().dirtyState) : update
      if (value) markedDirty = true
      set('dirtyState', value)
    },
    setFilled: (update: Update<boolean>) => set('filled', update),
    setFocused: (update: Update<boolean>) => set('focused', update),
  }

  let lastState: FieldRootState | undefined
  let lastValidation:
    | [FieldScope['getDescriptionProps'] | undefined, FieldRootState, FieldValidationValue]
    | undefined
  let lastContext: FieldContextValue | undefined
  let lastValidity: FieldValidityValue | undefined

  const stateOf = (s: S, o: O) => {
    const next = getFieldState(s, o)
    if (
      !lastState ||
      (Object.keys(next) as (keyof FieldRootState)[]).some((key) => lastState![key] !== next[key])
    ) {
      lastState = next
    }
    return lastState
  }

  const validationOf = (fieldState: FieldRootState, scope: FieldScope | undefined) => {
    const describe = scope?.getDescriptionProps
    if (!lastValidation || lastValidation[0] !== describe || lastValidation[1] !== fieldState) {
      lastValidation = [
        describe,
        fieldState,
        {
          getValidationProps: (disabled, props = {}) =>
            getValidationProps(describe ?? ((p) => p), fieldState, disabled, props),
          inputRef: validator.inputRef,
          registeredInputs: validator.registeredInputs,
          registerInput: validator.registerInput,
          getInputControl: validator.getInputControl,
          commit: validator.commit,
          change: validator.change,
        },
      ]
    }
    return lastValidation[2]
  }

  // `Field.Validity`'s transition, as `useTransitionStatus(invalid)` gave it.
  let mounted: boolean | undefined
  let frame: number | undefined
  const cancelFrame = () => {
    if (frame !== undefined) AnimationFrame.cancel(frame)
    frame = undefined
  }
  const stopTransition = instance.watch((tracker) => {
    if (instance.host.env === 'server') return
    const view = instance.view(tracker)
    const s = view.state as unknown as S
    const combined = getCombinedFieldValidityData(
      s.validityData,
      invalidOf(s, view.options as never),
    )
    const invalid = combined.state.valid === false
    const status = s.validityTransition
    if (mounted === undefined) {
      mounted = invalid
    } else if (invalid && !mounted) {
      mounted = true
      set('validityTransition', 'starting')
    } else if (!invalid && mounted && status !== 'ending') {
      cancelFrame()
      set('validityTransition', 'ending')
    } else if (invalid && status !== undefined) {
      cancelFrame()
      frame = AnimationFrame.request(() => {
        frame = undefined
        set('validityTransition', undefined)
      })
    }
  })

  // What the registry last published: the root syncs it after a commit that changed one of these.
  let synced: [boolean, string | undefined, FieldValidityData] | undefined
  const syncRoot = () => {
    const s = state()
    const o = options()
    const next: typeof synced = [invalidOf(s, o), o.name, s.validityData]
    if (synced && synced.every((value, index) => value === next[index])) return
    synced = next
    registry.sync(true)
  }

  const api: FieldApi = {
    context(s, o) {
      const st = s as S
      const op = o as O
      const fieldState = stateOf(st, op)
      const validation = validationOf(fieldState, op.labelable)
      const next = {
        invalid: invalidOf(st, op),
        name: nameOf(st, op),
        validityData: st.validityData,
        disabled: disabledOf(op),
        validationMode: validationModeOf(op),
        state: fieldState,
        validation,
      }
      const last = lastContext as Record<string, unknown> | undefined
      if (!last || (Object.keys(next) as (keyof typeof next)[]).some((k) => last[k] !== next[k])) {
        lastContext = {
          ...next,
          setValidityData,
          ...setters,
          focusOwnerRef,
          shouldValidateOnChange,
          registerFieldControl: registry.register,
        }
      }
      return lastContext!
    },
    validity(s, o) {
      const st = s as S
      const combined = getCombinedFieldValidityData(st.validityData, invalidOf(st, o as O))
      const status = st.validityTransition
      if (
        !lastValidity ||
        lastValidity.transitionStatus !== status ||
        lastValidity.value !== combined.value ||
        lastValidity.error !== combined.error ||
        lastValidity.errors !== combined.errors ||
        lastValidity.initialValue !== combined.initialValue ||
        (Object.keys(combined.state) as (keyof typeof combined.state)[]).some(
          (key) => lastValidity!.state[key] !== combined.state[key],
        )
      ) {
        lastValidity = { ...combined, validity: combined.state, transitionStatus: status }
      }
      return lastValidity
    },
    validate: registry.validate,
    isDisabled: (_, o) => disabledOf(o as O),
    errorMessage(key, match) {
      const s = state()
      const o = options()
      if (isFieldErrorRendered(s, o, match)) messages.set(key, getFieldError(s, o, match))
      return messages.get(key) ?? null
    },
    attachRoot(part) {
      syncRoot()
      const stopProps = part.watchProps?.(syncRoot)
      const stopReset = onFormReset(part.el, (form) =>
        instance.batch(() => {
          const value = registry.followReset(form)
          if (value === undefined) return
          setters.setFilled(value !== '')
          formOf(options()).clearErrors(nameOf(state(), options()))
          if (state().validityData.state.valid === false) validator.change(value)
        }),
      )
      return () => {
        stopProps?.()
        stopReset()
      }
    },
    attachLabel(el, part) {
      if (process.env.NODE_ENV !== 'production' && !warned.has(el)) {
        warned.add(el)
        warnOnLabelMismatch(el, isNative(part.props), part.props.scope?.forAttribute ?? 'htmlFor')
      }
      const held = hold<FieldScope['setLabelId']>(
        (write, id) => write(id),
        (write, id) => write((current) => (current === id ? undefined : current)),
      )
      const sync = () =>
        held.sync((part.props as { scope?: FieldScope }).scope?.setLabelId, el.id || undefined)
      sync()
      const stop = part.watchProps?.(sync)
      return () => {
        stop?.()
        held.release()
      }
    },
    attachMessage(el, part, error) {
      const held = hold<FieldScope['setMessageIds']>(
        (write, id) => id && write((ids) => ids.concat(id)),
        (write, id) => id && write((ids) => ids.filter((item) => item !== id)),
      )
      const sync = (s: S, o: O) => {
        const { scope, match } = part.props as { scope?: FieldScope; match?: FieldErrorMatch }
        const rendered = !error || isFieldErrorRendered(s, o, match)
        held.sync(scope?.setMessageIds, rendered && el.id ? el.id : undefined)
      }
      // An Error is evaluated again when it turns rendered or not: its props come back here.
      sync(state(), options())
      const stop = part.watchProps?.(() => sync(state(), options()))
      return () => {
        stop?.()
        held.release()
      }
    },
  }
  const messages = new Map<string, string | string[] | null | undefined>()
  return {
    api,
    destroy() {
      stopTransition()
      cancelFrame()
      validator.dispose()
      registry.delete()
    },
  }
}

const warned = new WeakSet<Element>()

/**
 * A part's id held in its scope: `add` when the scope's setter or the id changes, `remove` for
 * the one before. Keyed on the setter, which is stable, not the scope, which changes with it.
 */
function hold<Set>(
  add: (set: Set, id: string | undefined) => void,
  remove: (set: Set, id: string | undefined) => void,
) {
  let current: [Set | undefined, string | undefined] = [undefined, undefined]
  const drop = () => {
    if (current[0]) remove(current[0], current[1])
    current = [undefined, undefined]
  }
  return {
    sync(set: Set | undefined, id: string | undefined) {
      if (current[0] === set && current[1] === id) return
      drop()
      current = [set, id]
      if (set) add(set, id)
    },
    release: drop,
  }
}

/** A destroy and keep in the same task (StrictMode) keeps the runtime: its refs are the Field's. */
function release(instance: AnyInstance, runtime: FieldRuntime) {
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

const labelProps = /* @__PURE__ */ defineOptions({
  /** Each part's own key: a Field can hold several of each. */
  key: /* @__PURE__ */ opt.id({ internal: true }),
  nativeLabel: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<label>` element when replacing it via the `render` prop.',
  }),
  scope: /* @__PURE__ */ opt.value<FieldScope>({ internal: true }),
  itemDisabled: /* @__PURE__ */ opt.boolean({ internal: true }),
  id: /* @__PURE__ */ opt.id(),
})
const descriptionProps = /* @__PURE__ */ defineOptions({
  key: /* @__PURE__ */ opt.id({ internal: true }),
  scope: /* @__PURE__ */ opt.value<FieldScope>({ internal: true }),
  itemDisabled: /* @__PURE__ */ opt.boolean({ internal: true }),
  id: /* @__PURE__ */ opt.id(),
})
const errorProps = /* @__PURE__ */ defineOptions({
  key: /* @__PURE__ */ opt.id({ internal: true }),
  match: /* @__PURE__ */ opt.value<FieldErrorMatch>({
    doc: "Determines whether to show the error message according to the field's ValidityState.",
  }),
  scope: /* @__PURE__ */ opt.value<FieldScope>({ internal: true }),
  id: /* @__PURE__ */ opt.id(),
})
const itemProps = /* @__PURE__ */ defineOptions({
  key: /* @__PURE__ */ opt.id({ internal: true }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the wrapped control should ignore user interaction.',
  }),
})

type LabelProps = { nativeLabel?: boolean | undefined; scope?: FieldScope | undefined }
// A part context's props are the renderer's, defaults not filled.
const isNative = (props: LabelProps) => props.nativeLabel ?? true
const labelControl = (props: LabelProps) => ({
  nativeLabel: isNative(props),
  controlId: props.scope?.controlId,
})

/**
 * Field as a primitive (01 · The primitive). The root holds the field's state, its validation
 * (`FieldValidation`) and its registration with the Form (`FieldRegistry`); the renderer gives it
 * its Form context, its Fieldset's `disabled` and its labelable scope as options, and builds its
 * Field context from `api.context`. Label, Description and Error take the labelable scope they sit
 * in (`scope`) and a Field.Item's `disabled` (`itemDisabled`) as props. Field.Control is the Input
 * primitive (`@hamur/ui-core/input`); Field.Validity renders no element and reads
 * `api.validity`.
 */
export const fieldPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'field',
  options: fieldOptions,
  state: (): FieldStateInit => ({
    touchedState: false,
    dirtyState: false,
    filled: false,
    focused: false,
    validityData: DEFAULT_VALIDITY_DATA,
    registeredName: undefined,
    validityTransition: undefined,
  }),
  api: (context): FieldApi => {
    const { instance } = context
    let runtime = runtimes.get(instance)
    if (!runtime) runtimes.set(instance, (runtime = createFieldRuntime(context as never)))
    const kept = runtime
    context.own(() => release(instance, kept))
    return runtime.api
  },
  slots: (slot) => ({
    root: slot({
      attrs: fieldAttrs(rootState as never) as never,
      // Its state reads the validity, the invalid state and the name: the registry publishes them.
      state: (s, o) => rootState(s as never, o as never),
      bind: (_, part) => part.api.attachRoot(part),
    }),
    label: slot({
      props: labelProps,
      // Today's attribute order: the state's, then the id and `for`.
      attrs: {
        ...(fieldAttrs(itemState as never) as {}),
        id: (_, __, props) => props.id,
        for: (_, __, props) =>
          props.nativeLabel ? (props.scope?.controlId ?? undefined) : undefined,
      },
      on: {
        mousedown(event, { props }) {
          if (isNative(props)) handleLabelInteraction(event, labelControl(props))
        },
        click(event, { props }) {
          if (!isNative(props)) handleLabelInteraction(event, labelControl(props))
        },
        pointerdown(event, { props }) {
          if (!isNative(props)) event.preventDefault()
        },
      },
      bind: (el, part) => part.api.attachLabel(el, part),
      state: (s, o, p) => itemState(s as never, o as never, p),
    }),
    description: slot({
      props: descriptionProps,
      attrs: { ...(fieldAttrs(itemState as never) as {}), id: (_, __, props) => props.id },
      bind: (el, part) => part.api.attachMessage(el, part, false),
      state: (s, o, p) => itemState(s as never, o as never, p),
    }),
    error: slot({
      props: errorProps,
      attrs: { ...(fieldAttrs(rootState as never) as {}), id: (_, __, props) => props.id },
      present: (s, o, p) => isFieldErrorRendered(s as never, o as never, p.match),
      bind: (el, part) => part.api.attachMessage(el, part, true),
      state: (s, o, p) => ({
        ...rootState(s as never, o as never),
        transitionStatus: (isFieldErrorRendered(s as never, o as never, p.match)
          ? undefined
          : 'ending') as FieldTransitionStatus,
      }),
    }),
    item: slot({
      props: itemProps,
      attrs: fieldAttrs(itemState as never) as never,
      state: (s, o, p) => itemState(s as never, o as never, p),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`); Field.Control is Input's. */
export const fieldTags = {
  root: 'div',
  label: 'label',
  description: 'p',
  error: 'div',
  item: 'div',
} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const fieldDocs = {
  component: 'Field',
  source: 'packages/ui-dom/src/field.ts',
  parts: {
    Control: {
      export: 'FieldControl',
      description:
        'The form control to label and validate.\nRenders an `<input>` element.\n\nYou can omit this part and use any Base UI input component instead. For example,\n[Input](https://base-ui.com/react/components/input), [Checkbox](https://base-ui.com/react/components/checkbox),\nor [Select](https://base-ui.com/react/components/select), among others, will work with Field out of the box.',
      attributes: {
        'data-disabled': 'Present when the field is disabled.',
        'data-valid': 'Present when the field is in a valid state.',
        'data-invalid': 'Present when the field is in an invalid state.',
        'data-touched': 'Present when the field has been touched.',
        'data-dirty': "Present when the field's value has changed.",
        'data-filled': 'Present when the field is filled.',
        'data-focused': 'Present when the field control is focused.',
      },
      accepted: ['id', 'value', 'disabled', 'name', 'autoFocus'],
      props: {
        defaultValue: {
          type: 'string | number | readonly string[]',
          default: null,
          required: false,
          description: '',
        },
        onValueChange: {
          type: '((value: string, eventDetails: { reason: "none"; event: Event; cancel: () => void; allowPropagation: () => void; isCanceled: boolean; isPropagationAllowed: boolean; trigger: Element | undefined; }) => void)',
          default: null,
          required: false,
          description: 'Callback fired when the `value` changes. Use when controlled.',
        },
      },
    },
    Description: {
      slot: 'description',
      export: 'FieldDescription',
      description:
        'A paragraph with additional information about the field.\nRenders a `<p>` element.',
      attributes: {
        'data-disabled': 'Present when the field is disabled.',
        'data-valid': 'Present when the field is in a valid state.',
        'data-invalid': 'Present when the field is in an invalid state.',
        'data-touched': 'Present when the field has been touched.',
        'data-dirty': "Present when the field's value has changed.",
        'data-filled': 'Present when the field is filled.',
        'data-focused': 'Present when the field control is focused.',
      },
      accepted: ['id'],
      omit: ['id'],
    },
    Error: {
      slot: 'error',
      export: 'FieldError',
      description:
        'An error message displayed if the field control fails validation.\nRenders a `<div>` element.',
      attributes: {
        'data-disabled': 'Present when the field is disabled.',
        'data-valid': 'Present when the field is in a valid state.',
        'data-invalid': 'Present when the field is in an invalid state.',
        'data-touched': 'Present when the field has been touched.',
        'data-dirty': "Present when the field's value has changed.",
        'data-filled': 'Present when the field is filled.',
        'data-focused': 'Present when the field control is focused.',
        'data-starting-style': 'Present when the error message begins animating in.',
        'data-ending-style': 'Present when the error message is animating out.',
      },
      helper: ['data-starting-style', 'data-ending-style'],
      accepted: ['id'],
      props: {
        match: {
          type: 'boolean | keyof ValidityState',
          description:
            "Determines whether to show the error message according to the field's\n[ValidityState](https://developer.mozilla.org/en-US/docs/Web/API/ValidityState).\nSpecifying `true` will always show the error message, and lets external libraries\ncontrol the visibility.",
        },
      },
      omit: ['id'],
    },
    Item: {
      slot: 'item',
      export: 'FieldItem',
      description:
        'Groups individual items in a checkbox group or radio group with a label and description.\nRenders a `<div>` element.',
      attributes: {
        'data-disabled': 'Present when the field is disabled.',
        'data-valid': 'Present when the field is in a valid state.',
        'data-invalid': 'Present when the field is in an invalid state.',
        'data-touched': 'Present when the field has been touched.',
        'data-dirty': "Present when the field's value has changed.",
        'data-filled': 'Present when the field is filled.',
        'data-focused': 'Present when the field control is focused.',
      },
      props: {
        disabled: {
          description:
            'Whether the wrapped control should ignore user interaction.\nThe `disabled` prop on `<Field.Root>` takes precedence over this.',
        },
      },
    },
    Label: {
      slot: 'label',
      export: 'FieldLabel',
      description:
        'An accessible label that is automatically associated with the field control.\nRenders a `<label>` element.',
      attributes: {
        'data-disabled': 'Present when the field is disabled.',
        'data-valid': 'Present when the field is in a valid state.',
        'data-invalid': 'Present when the field is in an invalid state.',
        'data-touched': 'Present when the field has been touched.',
        'data-dirty': "Present when the field's value has changed.",
        'data-filled': 'Present when the field is filled.',
        'data-focused': 'Present when the field control is focused.',
      },
      accepted: ['id'],
      props: {
        nativeLabel: {
          description:
            'Whether the component renders a native `<label>` element when replacing it via the `render` prop.\nSet to `false` if the rendered element is not a label (for example, `<div>`).\n\nThis is useful to avoid inheriting label behaviors on `<button>` controls (such as `<Select.Trigger>` and `<Combobox.Trigger>`), including avoiding `:hover` on the button when hovering the label, and preventing clicks on the label from firing on the button.',
        },
      },
      omit: ['id'],
    },
    Root: {
      slot: 'root',
      export: 'FieldRoot',
      description: 'Groups all parts of the field.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-disabled': 'Present when the field is disabled.',
        'data-touched': 'Present when the field has been touched.',
        'data-dirty': "Present when the field's value has changed.",
        'data-valid': 'Present when the field is valid.',
        'data-invalid': 'Present when the field is invalid.',
        'data-filled': 'Present when the field is filled.',
        'data-focused': 'Present when the field control is focused.',
      },
      props: {
        name: {
          description:
            'Identifies the field when a form is submitted.\nTakes precedence over the `name` prop on the `<Field.Control>` component.',
        },
        actionsRef: {
          type: 'React.RefObject<FieldRootActions | null>',
          default: null,
          required: false,
          description:
            'A ref to imperative actions.\n- `validate`: Validates the field when called.',
        },
        dirty: {
          description:
            "Whether the field's value has been changed from its initial value.\nUseful when the field state is controlled by an external library.",
        },
        touched: {
          description:
            'Whether the field has been touched.\nUseful when the field state is controlled by an external library.',
        },
        disabled: {
          description:
            'Whether the component should ignore user interaction.\nTakes precedence over the `disabled` prop on the `<Field.Control>` component.',
        },
        invalid: {
          description:
            'Whether the field is invalid.\nUseful when the field state is controlled by an external library.',
        },
        validate: {
          type: '((value: unknown, formValues: Record<string, any>) => string | void | string[] | Promise<string | void | string[] | null> | null)',
          description:
            'A function for custom validation. Return a string or an array of strings with\nthe error message(s) if the value is invalid. Returning nothing, `null`, an empty\nstring, or an empty array means the value is valid.\nAsynchronous functions are supported, but they do not prevent form submission\nwhen using `validationMode="onSubmit"`.',
        },
        validationMode: {
          type: 'FormValidationMode',
          default: "'onSubmit'",
          description:
            'Determines when the field should be validated.\nThis takes precedence over the `validationMode` prop on `<Form>`.\n\n- `onSubmit`: triggers validation when the form is submitted, and re-validates on change after submission.\n- `onBlur`: triggers validation when the control loses focus.\n- `onChange`: triggers validation on every change to the control value.',
        },
        validationDebounceTime: {
          description:
            'How long to wait between `validate` callbacks if\n`validationMode="onChange"` is used. Specified in milliseconds.',
        },
      },
    },
    Validity: {
      export: 'FieldValidity',
      description:
        "Used to display a custom message based on the field's validity.\nRequires `children` to be a function that accepts field validity state as an argument.",
      bare: true,
      attributes: {},
      props: {
        children: {
          type: '(state: FieldValidityState) => React.ReactNode',
          default: null,
          required: true,
          description:
            'A function that accepts the field validity state as an argument.\n\n```jsx\n<Field.Validity>\n  {(validity) => {\n    return <div>...</div>\n  }}\n</Field.Validity>\n```',
        },
      },
    },
  },
  others: [
    {
      name: 'unstable_useHasFieldRoot',
      description:
        "Whether a `Field.Root` is above. Unstable: lets a styled part that Base UI's field requires\nrender without one (the `ui` registry's `FieldDescription`).",
    },
  ],
}

export const fieldTree: PartTree = {
  component: 'Field',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Label', children: ['Email'] },
      { part: 'Control', props: { required: true } },
      { part: 'Description', children: ['We never share it'] },
      { part: 'Error', bind: { match: 'match' }, children: ['Enter an email'] },
      { part: 'Error', bind: { match: 'match' } },
      {
        part: 'Validity',
        fn: { args: ['$validity'] },
        children: [{ part: 'span', children: [{ read: '$validity.validity.valid' }] }],
      },
      {
        part: 'Item',
        when: 'item',
        children: [
          { part: 'Label', children: ['Item'] },
          { part: 'Description', children: ['Item hint'] },
        ],
      },
    ],
  },
}
