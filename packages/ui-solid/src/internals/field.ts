import {
  createContext,
  createEffect,
  createSignal,
  onCleanup,
  onSettled,
  untrack,
  useContext,
} from 'solid-js'
import { createFieldFocusTracker, DEFAULT_VALIDITY_STATE, getAriaLabelledBy } from '@hamur/ui-core'
import type { FieldContextValue, FieldValidationValue } from '@hamur/ui-dom/field'
import type { FieldControlRegistration, FormContextValue, Props, Ref } from '@hamur/ui-core'
import { useBaseUiId } from './ids'

/*
 * The Form, Labelable and Field contexts a control reads (BN-199): one stable object of getters
 * per root. A Form's and a Field's follow `api.context` of their primitives (BN-475); the defaults
 * are what a control outside a Field gets (upstream's defaults, as Vue's `useFieldContext()` returns them).
 */

// Form

/** The Form as controls read it; `snapshot` is its current value, which a Field's options take. */
export interface FormContext extends FormContextValue {
  readonly snapshot: FormContextValue
}

export const FormRootContext = createContext<FormContext | null>(null)

const defaultFormValue: FormContextValue = {
  errors: {},
  clearErrors() {},
  elementRef: { current: null },
  formRef: { current: { fields: new Map() } },
  validationMode: 'onSubmit',
  submitCountRef: { current: 0 },
}
const defaultFormContext: FormContext = { ...defaultFormValue, snapshot: defaultFormValue }

export function useFormContext(): FormContext {
  return useContext(FormRootContext) ?? defaultFormContext
}

// Labelable

export interface LabelableContext {
  readonly controlId: string | null | undefined
  registerControlId(source: symbol, id: string | null | undefined): void
  resetControlId(): void
  readonly labelId: string | undefined
  readonly messageIds: string[]
  getDescriptionProps(props: Props): Props
  /** Sets the label id, or updates it (the Field's label registers itself here). */
  setLabelId(
    update: string | undefined | ((current: string | undefined) => string | undefined),
  ): void
  /** Updates the message ids (the Field's descriptions and errors register themselves here). */
  setMessageIds(update: (ids: string[]) => string[]): void
  /** Adds a description or error id to the controls' `aria-describedby`; returns the remover. */
  addMessageId(id: string): () => void
  /** Calls the listener after the provider rendered again (a sibling `<label for>` may have mounted). */
  subscribeUpdated(listener: () => void): () => void
  readonly provided: boolean
}

export const LabelableRootContext = createContext<LabelableContext | null>(null)

const defaultLabelableContext: LabelableContext = {
  controlId: undefined,
  registerControlId() {},
  resetControlId() {},
  labelId: undefined,
  messageIds: [],
  getDescriptionProps: (props) => props,
  setLabelId() {},
  setMessageIds() {},
  addMessageId: () => () => {},
  subscribeUpdated: () => () => {},
  provided: false,
}

export function useLabelableContext(): LabelableContext {
  return useContext(LabelableRootContext) ?? defaultLabelableContext
}

/**
 * The control's id: the provider's when it is registered there, else `id`, else a generated one.
 * Registers `id` with the provider as upstream does (a no-op outside a Field).
 */
export function useLabelableId(params: {
  id?: () => string | null | undefined
  enabled?: () => boolean
}): () => string | null | undefined {
  const labelable = useLabelableContext()
  const defaultId = useBaseUiId()
  const source = Symbol('control')
  let registered = false
  let hadExplicitId = false

  const unregister = () => {
    if (registered && labelable.provided) {
      registered = false
      labelable.registerControlId(source, undefined)
    }
  }

  if (labelable.provided) {
    createEffect(
      () => ({ id: params.id?.(), enabled: params.enabled?.() ?? true }),
      ({ id, enabled }) => {
        if (!enabled) {
          unregister()
          return
        }
        let nextId: string | null | undefined
        if (id !== undefined) {
          hadExplicitId = true
          nextId = id
        } else if (hadExplicitId) {
          nextId = defaultId()
        } else {
          // An id-less replacement claims the provider's fallback.
          labelable.resetControlId()
          return
        }
        registered = true
        labelable.registerControlId(source, nextId)
      },
    )
    onCleanup(unregister)
  }

  return () => {
    const enabled = params.enabled?.() ?? true
    return (enabled ? labelable.controlId : undefined) ?? params.id?.() ?? defaultId()
  }
}

/**
 * `aria-labelledby` as upstream resolves it: the explicit one, else the Field label's id, else the
 * id of a native `<label>` associated with `source` (found after the DOM is attached and again
 * when the inputs change or the Field renders).
 */
export function useAriaLabelledBy(params: {
  explicit: () => string | undefined
  labelId: () => string | undefined
  source: () => HTMLElement | null
  enabled: () => boolean
  sourceId: () => string | undefined
  ariaLabel: () => string | undefined
}): () => string | undefined {
  const [fallback, setFallback] = createSignal<string | undefined>()
  const generated = useBaseUiId()
  const labelable = useLabelableContext()
  const hasAriaLabel = () => Boolean(params.ariaLabel()?.trim())

  createEffect(
    () => ({
      skip: Boolean(params.explicit() || params.labelId() || hasAriaLabel() || !params.enabled()),
      sourceId: params.sourceId(),
    }),
    ({ skip, sourceId }) => {
      const refresh = () => {
        setFallback(
          skip
            ? undefined
            : getAriaLabelledBy(params.source(), sourceId ? `${sourceId}-label` : generated()),
        )
      }
      refresh()
      // A sibling label that mounted in the provider's render does not re-run this effect.
      return labelable.subscribeUpdated(refresh)
    },
  )

  return () => params.explicit() ?? (hasAriaLabel() ? undefined : params.labelId()) ?? fallback()
}

// Field

export type FieldValidationApi = FieldValidationValue

/** The Field as controls read it: its primitive's context, with `validate` and `provided`. */
export interface FieldContext extends FieldContextValue {
  validate(): void
  readonly provided: boolean
}

export const FieldRootContext = createContext<FieldContext | null>(null)

/**
 * Stands in outside a Field. A fresh one per call, as in Vue and Svelte: controls write their input
 * into `validation.inputRef`, and one shared object kept the last control (and its tree) alive after
 * unmount.
 */
const defaultFieldContext = (): FieldContext => ({
  invalid: undefined,
  name: undefined,
  validityData: {
    state: DEFAULT_VALIDITY_STATE,
    errors: [],
    error: '',
    value: '',
    initialValue: null,
  },
  disabled: undefined,
  setValidityData() {},
  shouldValidateOnChange: () => false,
  setTouched() {},
  setDirty() {},
  setFilled() {},
  setFocused() {},
  focusOwnerRef: { current: undefined },
  validationMode: 'onSubmit',
  state: {
    disabled: false,
    valid: null,
    touched: false,
    dirty: false,
    filled: false,
    focused: false,
  },
  registerFieldControl() {},
  validation: {
    inputRef: { current: null },
    registeredInputs: new Map(),
    registerInput: () => () => {},
    getInputControl: () => null,
    commit: async () => {},
    change() {},
    getValidationProps: (_disabled, props = {}) => props,
  },
  validate() {},
  provided: false,
})

export function useFieldContext(): FieldContext {
  return useContext(FieldRootContext) ?? defaultFieldContext()
}

/**
 * A Field context that reads the state and `disabled` of `real` and does nothing else: a control
 * inside a composite (the inputs of a range picker) shows the Field's state, while the composite
 * registers, validates and marks the Field itself. Provide it with `<FieldRootContext value>`.
 */
export function createMutedFieldContext(real: FieldContext): FieldContext {
  return Object.defineProperties(defaultFieldContext(), {
    state: { get: () => real.state, enumerable: true },
    disabled: { get: () => real.disabled, enumerable: true },
  })
}

/** Registers the control with the Field while it is `enabled`; reads happen in the compute. */
function sameRegistration(
  a: FieldControlRegistration | undefined,
  b: FieldControlRegistration | undefined,
) {
  if (!a || !b) {
    return a === b
  }
  return (
    a.controlRef === b.controlRef &&
    a.getValue === b.getValue &&
    a.id === b.id &&
    a.name === b.name &&
    Object.is(a.value, b.value)
  )
}

export function useRegisterFieldControl(options: {
  controlRef: FieldControlRegistration['controlRef']
  id: () => string | undefined
  value: () => unknown
  getValue?: () => unknown
  enabled: () => boolean
  name?: () => string | undefined
}) {
  const field = useFieldContext()
  const source = Symbol('field-control')
  let last: FieldControlRegistration | undefined | null = null

  createEffect(
    () =>
      options.enabled()
        ? {
            controlRef: options.controlRef,
            getValue: options.getValue,
            id: options.id(),
            name: options.name?.(),
            value: options.value(),
          }
        : undefined,
    (registration) => {
      // As upstream's effect dependencies: a re-run that yields the same registration does not
      // register again. Two controls in one Field (a Field-aware input in `Combobox.Input`'s
      // `render`) would otherwise take the registration from each other on every run, and each
      // switch changes the field state both read.
      if (last !== null && sameRegistration(last, registration)) {
        return
      }
      last = registration
      field.registerFieldControl(source, registration)
    },
  )
  onCleanup(() => field.registerFieldControl(source, undefined))
}

/** Tracks which control owns the Field's focused state; returns the tracker for focus and blur. */
export function useSetFieldFocused(
  getDisabled: () => boolean | undefined,
  target: Ref<Element | null>,
  onFocusedChange?: (focused: boolean) => void,
) {
  const field = useFieldContext()
  const track = createFieldFocusTracker(
    getDisabled,
    field.focusOwnerRef,
    field.setFocused,
    onFocusedChange,
  )

  // A control that is focused when it mounts (or when it stops being disabled) claims the focus.
  const reclaim = () => {
    const element = target.current
    const root = element?.getRootNode() as Document | ShadowRoot | undefined
    if (root?.activeElement === element) {
      track(true)
    }
  }
  onSettled(() => untrack(reclaim))
  let first = true
  let lastDisabled: boolean | undefined
  createEffect(
    // A boolean: a getter that returns `undefined` and `false` in turn is not a change.
    () => Boolean(getDisabled()),
    (disabled) => {
      if (first) {
        first = false
        lastDisabled = disabled
        return
      }
      // The compute runs again whenever a value it read changes (the props of a `render` element
      // follow the Field state this effect writes), so only a change of `disabled` releases and
      // reclaims the focus.
      if (disabled === lastDisabled) {
        return
      }
      lastDisabled = disabled
      untrack(() => {
        track(false)
        reclaim()
      })
    },
  )
  onCleanup(() => track(false))
  return track
}

/** Calls `onChange(previous)` after the value changed, never for the first value (upstream's `useValueChanged`). */
export function useValueChanged<T>(value: () => T, onChange: (next: T, previous: T) => void) {
  let first = true
  createEffect(value, (next, previous) => {
    if (first) {
      first = false
      return
    }
    untrack(() => onChange(next, previous as T))
  })
}
