import { getContext, onDestroy, onMount, setContext, tick, untrack } from 'svelte'
import { BROWSER } from 'esm-env'
import {
  createControllableState,
  createFieldFocusTracker,
  DEFAULT_VALIDITY_STATE,
  FieldValidation,
  getAriaLabelledBy,
  getCombinedFieldValidityData,
  getFormError,
  hasFormError,
  mergeDescribedBy,
  pickControlId,
} from '@hamur/ui-core'
import type {
  ControllableState,
  ControllableStateOptions,
  FieldControlRegistration,
  FieldRootState,
  FieldValidityData,
  FormRegistry,
  FormValidationMode,
  Props,
  ReactiveHost,
  Ref as CoreRef,
} from '@hamur/ui-core'
import { whenAnimationsFinished } from '@hamur/ui-dom'
import type { FieldApi, FieldScope } from '@hamur/ui-dom/field'
import type { FieldsetApi } from '@hamur/ui-core/fieldset'
import type { FormApi, FormContextValue } from '@hamur/ui-core/form'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { flushStyles } from '@hamur/ui-dom/popups/timeout'
import { useSelect } from './primitive.svelte'

export type Getter<T> = () => T

interface IdScope {
  readonly prefix: string
  /** The component hydrates server markup (see `useIsHydrating`). */
  readonly hydrating: boolean
  count: number
}

/** `$props.id()` of a client-only render is `c<n>`; a hydration reads the server's id instead. */
const isHydrationId = (uid: string) => BROWSER && !/^c\d+$/.test(uid)

let idCounter = 0
let idScope: IdScope | undefined

/**
 * Makes the ids that the calling component generates (`useBaseUiId`, directly or through a helper)
 * come from its `$props.id()`. Call it first in the component's script:
 *
 *     const uid = $props.id()
 *     useIdScope(uid)
 *
 * `$props.id()` is the same on the server and in the hydration of that markup, so a server render
 * and its hydration generate the same ids; a module counter would continue from whatever earlier
 * renders left it at. `$props.id()` only works at the top level of a component, so the helpers
 * cannot call it themselves. A component's script runs before its children's, so the ids it
 * generates while it initializes are in its own scope.
 */
export function useIdScope(uid: string) {
  const scope = { prefix: `base-ui-${uid}`, hydrating: isHydrationId(uid), count: 0 }
  idScope = scope
  // A render (or hydration) creates its components synchronously; the scope ends with it, so a
  // later render does not continue an earlier one's.
  queueMicrotask(() => {
    if (idScope === scope) {
      idScope = undefined
    }
  })
}

/**
 * Whether the calling component renders on the server or hydrates server markup, like upstream's
 * `useIsHydrating`: true on the server and in the hydration pass, false once the component has
 * mounted and for a client-only render. `uid` is the component's `$props.id()`, which is `c<n>`
 * in a client-only render and the server's id in a hydration.
 */
export function useIsHydrating(uid: string) {
  let hydrating = $state(!BROWSER || isHydrationId(uid))
  if (BROWSER && hydrating) {
    onMount(() => {
      hydrating = false
    })
  }
  return {
    get value() {
      return hydrating
    },
  }
}

/**
 * `$effect.pre` for what upstream does in a layout effect (a label or control registering its id).
 * On the client a pre effect runs during setup, so the first render sees what it set; a React
 * layout effect runs after the render, and the server runs neither. In a hydration this effect's
 * first run waits until the component has mounted, so the hydration renders what the server did.
 * The calling component must have called `useIdScope`, which tells whether it hydrates.
 */
export function useLayoutPreEffect(effect: () => void | (() => void)) {
  if (!idScope?.hydrating) {
    $effect.pre(effect)
    return
  }
  let mounted = $state(false)
  onMount(() => {
    mounted = true
  })
  $effect.pre(() => {
    if (mounted) {
      return effect()
    }
    return undefined
  })
}

export function useBaseUiId(idProp?: Getter<string | undefined>) {
  const scope = idScope
  const generated = scope
    ? `${scope.prefix}${scope.count++ === 0 ? '' : `-${scope.count}`}`
    : `base-ui-svelte-${++idCounter}`
  // A derived, so effects reading it only rerun when the id itself changes.
  const value = $derived(idProp?.() ?? generated)
  return {
    get value() {
      return value
    },
  }
}

/**
 * Core's `ReactiveHost` for a component: cells are raw `$state`, `schedule` runs after the pending
 * updates are applied (`tick()`), and cleanups run on destroy. Call during component setup.
 */
export function useReactiveHost(): ReactiveHost {
  return {
    untrack,
    onCleanup: onDestroy,
    schedule(fn) {
      void tick().then(fn)
    },
    cell(initial) {
      let value = $state.raw(initial)
      return {
        get: () => value,
        set(next) {
          value = next
        },
      }
    },
  }
}

/** Core's `createControllableState` over the component's `useReactiveHost()`. Call during setup. */
export function useControllableState<T>(
  options: ControllableStateOptions<T>,
): ControllableState<T> {
  return createControllableState(useReactiveHost(), options)
}

/** Runs after the DOM update when `value` changed, with the previous value. */
export function useValueChanged<T>(value: Getter<T>, onChange: (previous: T) => void) {
  let previous = untrack(value)
  $effect(() => {
    const next = value()
    if (next !== previous) {
      const old = previous
      previous = next
      untrack(() => onChange(old))
    }
  })
}

// Form

export interface FormContext {
  readonly errors: Record<string, string | string[]>
  clearErrors(name: string | undefined): void
  elementRef: CoreRef<HTMLFormElement | null>
  form: FormRegistry
  readonly validationMode: FormValidationMode
  submitCountRef: CoreRef<number>
}

const FormKey = Symbol('Form')

// Shared, as upstream's default context is: the Fields outside a Form register in one registry,
// which a Stepper outside a Form validates.
const DEFAULT_FORM_REGISTRY: FormRegistry = { fields: new Map() }

const defaultFormContext = (): FormContext => ({
  errors: {},
  clearErrors() {},
  elementRef: { current: null },
  form: DEFAULT_FORM_REGISTRY,
  validationMode: 'onSubmit',
  submitCountRef: { current: 0 },
})

export const provideForm = (context: FormContext) => setContext(FormKey, context)
export const provideDefaultFormContext = () => setContext(FormKey, defaultFormContext())
export const useFormContext = () =>
  getContext<FormContext | undefined>(FormKey) ?? defaultFormContext()

// Labelable

export interface LabelableContext {
  readonly controlId: string | null | undefined
  registerControlId(source: symbol, id: string | null | undefined): void
  resetControlId(): void
  readonly labelId: string | undefined
  setLabelId(update: (current: string | undefined) => string | undefined): void
  readonly messageIds: string[]
  setMessageIds(update: (current: string[]) => string[]): void
  getDescriptionProps(props: Props): Props
  provided: boolean
}

const LabelableKey = Symbol('Labelable')

const defaultLabelableContext = (): LabelableContext => ({
  controlId: undefined,
  registerControlId() {},
  resetControlId() {},
  labelId: undefined,
  setLabelId() {},
  messageIds: [],
  setMessageIds() {},
  getDescriptionProps: (props) => props,
  provided: false,
})

export const useLabelableContext = () =>
  getContext<LabelableContext | undefined>(LabelableKey) ?? defaultLabelableContext()

/** A Labelable context of its own, for a control that the Field's label does not name. */
export const provideDefaultLabelableContext = () =>
  setContext(LabelableKey, defaultLabelableContext())

export function provideUnlabeledControlContext() {
  const parent = useLabelableContext()
  const context: LabelableContext = {
    controlId: undefined,
    registerControlId() {},
    resetControlId() {},
    labelId: undefined,
    setLabelId() {},
    get messageIds() {
      return parent.messageIds
    },
    setMessageIds: (update) => parent.setMessageIds(update),
    getDescriptionProps: (props) => parent.getDescriptionProps(props),
    provided: parent.provided,
  }
  setContext(LabelableKey, context)
  return context
}

/**
 * The enclosing Labelable context with `controlId` replaced by `id` when it is defined, so a
 * control given an explicit id renders it in server markup too, while it still registers with
 * the enclosing scope (Password Input's Input, as the React mirror and Vue).
 */
export function provideLabelableControlId(id: Getter<string | undefined>) {
  const parent = useLabelableContext()
  const context: LabelableContext = {
    get controlId() {
      return id() ?? parent.controlId
    },
    registerControlId: (source, nextId) => parent.registerControlId(source, nextId),
    resetControlId: () => parent.resetControlId(),
    get labelId() {
      return parent.labelId
    },
    setLabelId: (update) => parent.setLabelId(update),
    get messageIds() {
      return parent.messageIds
    },
    setMessageIds: (update) => parent.setMessageIds(update),
    getDescriptionProps: (props) => parent.getDescriptionProps(props),
    provided: parent.provided,
  }
  setContext(LabelableKey, context)
  return context
}

export function provideLabelable() {
  const defaultId = useBaseUiId().value
  const parent = useLabelableContext()
  let controlIdState = $state.raw<string | null | undefined>(defaultId)
  let labelId = $state.raw<string | undefined>()
  let messageIds = $state.raw<string[]>([])
  const registrations = new Map<symbol, string | null>()
  // An id-less control asked for the fallback while an outgoing control was still registered.
  // Svelte creates the replacement before it destroys the outgoing one.
  let resetPending = false

  const context: LabelableContext = {
    get controlId() {
      return controlIdState === undefined ? defaultId : controlIdState
    },
    registerControlId(source, nextId) {
      if (nextId === undefined) {
        registrations.delete(source)
      } else {
        registrations.set(source, nextId)
        resetPending = false
      }
      if (registrations.size === 0 && resetPending) {
        resetPending = false
        controlIdState = defaultId
        return
      }
      controlIdState = pickControlId(
        registrations,
        untrack(() => controlIdState),
      )
    },
    resetControlId() {
      if (registrations.size === 0) {
        controlIdState = defaultId
      } else {
        resetPending = true
      }
    },
    get labelId() {
      return labelId
    },
    setLabelId(update) {
      labelId = update(untrack(() => labelId))
    },
    get messageIds() {
      return messageIds
    },
    setMessageIds(update) {
      messageIds = update(untrack(() => messageIds))
    },
    getDescriptionProps: (props) => mergeDescribedBy(props, parent.messageIds, messageIds),
    provided: true,
  }
  setContext(LabelableKey, context)
  return context
}

export function useLabelableId(params: {
  id?: Getter<string | null | undefined>
  enabled?: Getter<boolean>
}) {
  const labelable = useLabelableContext()
  const defaultId = useBaseUiId().value
  const source = Symbol('control')
  let hasRegistered = false
  let hadExplicitId = false

  const unregister = () => {
    if (hasRegistered && labelable.provided) {
      hasRegistered = false
      labelable.registerControlId(source, undefined)
    }
  }

  // Registers before the first render so the label sees the id (after the hydration, as upstream).
  useLayoutPreEffect(() => {
    const id = params.id?.()
    const enabled = params.enabled?.() ?? true
    untrack(() => {
      if (!enabled || !labelable.provided) {
        unregister()
        return
      }

      let nextId: string | null | undefined
      if (id !== undefined) {
        hadExplicitId = true
        nextId = id
      } else if (hadExplicitId) {
        nextId = defaultId
      } else {
        // An id-less replacement claims the provider's fallback.
        labelable.resetControlId()
        return
      }

      hasRegistered = true
      labelable.registerControlId(source, nextId)
    })
  })

  onDestroy(unregister)

  return {
    get value() {
      const enabled = params.enabled?.() ?? true
      return (enabled ? labelable.controlId : undefined) ?? params.id?.() ?? defaultId
    },
  }
}

/**
 * `getAriaLabelledBy`, skipped when the control's document has no `<label>` at all. The lookup
 * queries the whole tree once per control, and a Svelte tree carries an anchor comment and text
 * node per block, so mounting 1000 Switches spent 60% of its time in that query (two lookups per
 * control then; one since the duplicate `onMount` below is gone, still 43%). The tag collection is
 * live and the browser caches its length until the tree changes, so the controls that mount
 * together check it once. Without a `<label>` the lookup could not find one anyway.
 */
function findLabelledBy(source: HTMLElement | null, generatedLabelId: string | undefined) {
  const root = source?.getRootNode()
  if (root?.nodeType === 9 /* DOCUMENT_NODE */) {
    if ((root as Document).getElementsByTagName('label').length === 0) {
      return undefined
    }
  }
  return getAriaLabelledBy(source, generatedLabelId)
}

export function useAriaLabelledBy(params: {
  explicit: Getter<string | undefined>
  labelId: Getter<string | undefined>
  source: CoreRef<HTMLElement | null>
  /** The element carrying `aria-label`, which `render` may have set. */
  root: CoreRef<HTMLElement | null>
  enabled: Getter<boolean>
  sourceId: Getter<string | undefined>
  ariaLabel: Getter<string | undefined>
}) {
  let fallback = $state.raw<string | undefined>()
  let domAriaLabel = $state.raw<string | undefined>()
  const generated = useBaseUiId()
  const ariaLabel = () => params.ariaLabel() ?? domAriaLabel
  const hasAriaLabel = () => Boolean(ariaLabel()?.trim())

  const refresh = () => {
    domAriaLabel = params.root.current?.getAttribute('aria-label') ?? undefined
    const sourceId = params.sourceId()
    fallback =
      params.explicit() || params.labelId() || hasAriaLabel() || !params.enabled()
        ? undefined
        : findLabelledBy(params.source.current, sourceId ? `${sourceId}-label` : generated.value)
  }
  // DOM association changes are only visible after a commit. The effect's first run is the mount
  // lookup: an `onMount(refresh)` beside it ran the lookup twice per control.
  $effect(() => {
    void [params.explicit(), params.labelId(), params.enabled(), params.sourceId()]
    void params.ariaLabel()
    untrack(refresh)
  })

  return {
    get value() {
      return params.explicit() ?? (hasAriaLabel() ? undefined : params.labelId()) ?? fallback
    },
  }
}

/** Registers an id with a provider for as long as the part is mounted. */
export function useRegisteredLabelId(
  idProp: Getter<string | undefined>,
  setLabelId: (update: (current: string | undefined) => string | undefined) => void,
) {
  const id = useBaseUiId(idProp)
  useLayoutPreEffect(() => {
    const next = id.value
    untrack(() => setLabelId(() => next))
    return () => untrack(() => setLabelId((current) => (current === next ? undefined : current)))
  })
  return id
}

// Fieldset

export interface FieldsetContext {
  readonly disabled: boolean
  readonly legendId: string | undefined
  setLegendId(update: (current: string | undefined) => string | undefined): void
}

const FieldsetKey = Symbol('Fieldset')

export const provideFieldset = (context: FieldsetContext) => setContext(FieldsetKey, context)
export const useFieldsetContext = () => getContext<FieldsetContext | undefined>(FieldsetKey)
export const provideNoFieldset = () => setContext(FieldsetKey, undefined)

// Field

export interface FieldValidationApi {
  inputRef: CoreRef<HTMLInputElement | null>
  /** Registers a control's hidden input; returns the function that unregisters it. */
  registerInput: FieldValidation['registerInput']
  /** The control of the registered input that validation currently represents. */
  getInputControl: FieldValidation['getInputControl']
  readonly registeredInputs: FieldValidation['registeredInputs']
  commit: FieldValidation['commit']
  change: FieldValidation['change']
  getValidationProps(disabled: boolean, props?: Props): Props
}

export interface FieldContext {
  readonly invalid: boolean | undefined
  readonly name: string | undefined
  readonly validityData: FieldValidityData
  readonly disabled: boolean | undefined
  setTouched(value: boolean): void
  setDirty(value: boolean): void
  setFilled(value: boolean): void
  setFocused(value: boolean): void
  focusOwnerRef: CoreRef<unknown>
  readonly validationMode: FormValidationMode
  shouldValidateOnChange(): boolean
  readonly state: FieldRootState
  registerFieldControl(source: symbol, registration?: FieldControlRegistration): void
  validation: FieldValidationApi
  validate(): void
  provided: boolean
}

const FieldKey = Symbol('Field')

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
  setTouched() {},
  setDirty() {},
  setFilled() {},
  setFocused() {},
  focusOwnerRef: { current: undefined },
  validationMode: 'onSubmit',
  shouldValidateOnChange: () => false,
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
    registerInput: () => () => {},
    getInputControl: () => null,
    registeredInputs: new Map(),
    commit: async () => {},
    change() {},
    getValidationProps: (_disabled, props = {}) => props,
  },
  validate() {},
  provided: false,
})

export function useFieldContext(optional = true) {
  const context = getContext<FieldContext | undefined>(FieldKey) ?? defaultFieldContext()
  if (!context.provided && !optional) {
    throw new Error(
      'Base UI: FieldRootContext is missing. Field parts must be placed within <Field.Root>.',
    )
  }
  return context
}

/** A Field context of its own for a control that is not the Field's control. */
export const provideDefaultFieldContext = () => setContext(FieldKey, defaultFieldContext())

/**
 * A Field context that reads the state and `disabled` of `real` and does nothing else: a control
 * inside a composite (the inputs of a range picker) shows the Field's state, while the composite
 * registers, validates and marks the Field itself.
 */
export function provideMutedFieldContext(real: FieldContext) {
  const muted = Object.defineProperties(defaultFieldContext(), {
    state: { get: () => real.state },
    disabled: { get: () => real.disabled },
  })
  return setContext(FieldKey, muted)
}

/** The Svelte Field context over a Field instance: its `api.context`, followed. */
export function provideFieldContext(instance: AnyInstance) {
  const api = instance.api as FieldApi
  const value = useSelect(instance, api.context)
  const first = value.value
  const { validation } = first
  const context: FieldContext = {
    get invalid() {
      return value.value.invalid
    },
    get name() {
      return value.value.name
    },
    get validityData() {
      return value.value.validityData
    },
    get disabled() {
      return value.value.disabled
    },
    setTouched: first.setTouched,
    setDirty: first.setDirty,
    setFilled: first.setFilled,
    setFocused: first.setFocused,
    focusOwnerRef: first.focusOwnerRef,
    get validationMode() {
      return value.value.validationMode
    },
    shouldValidateOnChange: first.shouldValidateOnChange,
    get state() {
      return value.value.state
    },
    registerFieldControl: first.registerFieldControl,
    validation: {
      inputRef: validation.inputRef,
      registeredInputs: validation.registeredInputs,
      registerInput: validation.registerInput,
      getInputControl: validation.getInputControl,
      commit: validation.commit,
      change: validation.change,
      getValidationProps: (disabled, props) =>
        value.value.validation.getValidationProps(disabled, props),
    },
    validate: api.validate,
    provided: true,
  }
  setContext(FieldKey, context)
  return context
}

/** The Svelte Form context over a Form instance. */
export function provideFormContext(instance: AnyInstance) {
  const value = useSelect(instance, (instance.api as FormApi).context)
  const { elementRef, formRef, submitCountRef } = value.value
  setContext(FormKey, {
    get errors() {
      return value.value.errors
    },
    clearErrors: (name) => value.value.clearErrors(name),
    elementRef,
    form: formRef.current,
    get validationMode() {
      return value.value.validationMode
    },
    submitCountRef,
  } satisfies FormContext)
}

/** The Svelte Fieldset context over a Fieldset instance. */
export function provideFieldsetContext(instance: AnyInstance) {
  const api = instance.api as FieldsetApi
  const value = useSelect(instance, api.context)
  setContext(FieldsetKey, {
    get disabled() {
      return value.value.disabled
    },
    get legendId() {
      return value.value.legendId
    },
    setLegendId: api.setLegendId,
  } satisfies FieldsetContext)
}

/** What a Form gives the Fields of the Field primitive, from the Svelte Form context. */
export const formOption = (form: FormContext): FormContextValue => ({
  errors: form.errors,
  clearErrors: form.clearErrors,
  elementRef: form.elementRef,
  formRef: { current: form.form },
  validationMode: form.validationMode,
  submitCountRef: form.submitCountRef,
})

const scopes = new WeakMap<LabelableContext, FieldScope>()

/** The labelable scope as the Field primitive reads it: the same object while its values are. */
export function scopeOf(labelable: LabelableContext): FieldScope {
  const { controlId, labelId } = labelable
  const last = scopes.get(labelable)
  if (last && last.controlId === controlId && last.labelId === labelId) return last
  const scope: FieldScope = {
    controlId,
    labelId,
    setLabelId: (update) =>
      labelable.setLabelId(typeof update === 'function' ? update : () => update),
    setMessageIds: labelable.setMessageIds,
    getDescriptionProps: labelable.getDescriptionProps,
  }
  scopes.set(labelable, scope)
  return scope
}

export function useRegisterFieldControl(options: {
  controlRef: FieldControlRegistration['controlRef']
  id: Getter<string | undefined>
  value: Getter<unknown>
  getValue?: () => unknown
  enabled: Getter<boolean>
  name?: Getter<string | undefined>
}) {
  const { registerFieldControl } = useFieldContext()
  const source = Symbol('field-control')

  $effect(() => {
    const registration = options.enabled()
      ? {
          controlRef: options.controlRef,
          getValue: options.getValue,
          id: options.id(),
          name: options.name?.(),
          value: options.value(),
        }
      : undefined
    untrack(() => registerFieldControl(source, registration))
  })

  onDestroy(() => registerFieldControl(source, undefined))
}

export function useSetFieldFocused(
  getDisabled: Getter<boolean | undefined>,
  target: CoreRef<Element | null>,
  onFocusedChange?: (focused: boolean) => void,
) {
  const { setFocused, focusOwnerRef } = useFieldContext()
  const track = createFieldFocusTracker(getDisabled, focusOwnerRef, setFocused, onFocusedChange)

  const reclaim = () => {
    const element = target.current
    const root = element?.getRootNode() as Document | ShadowRoot | undefined
    if (root?.activeElement === element) {
      track(true)
    }
  }
  onMount(reclaim)
  useValueChanged(getDisabled, () => {
    track(false)
    reclaim()
  })
  onDestroy(() => track(false))
  return track
}

export function useFieldMessage(getId: Getter<string | undefined>, getEnabled: Getter<boolean>) {
  const labelable = useLabelableContext()
  $effect.pre(() => {
    const id = getId()
    if (!id || !getEnabled()) {
      return
    }
    untrack(() => labelable.setMessageIds((ids) => ids.concat(id)))
    return () => untrack(() => labelable.setMessageIds((ids) => ids.filter((item) => item !== id)))
  })
}

export type TransitionStatus = 'starting' | 'ending' | undefined

/** Mounts while `rendered`, keeping the element until its exit animations finish. */
export function useTransitionStatus(
  getOpen: Getter<boolean>,
  getElement: Getter<HTMLElement | null>,
) {
  let mounted = $state(untrack(getOpen))
  let transitionStatus = $state<TransitionStatus>()
  let frame = 0
  let controller: AbortController | undefined
  let previous = untrack(getOpen)

  $effect.pre(() => {
    const open = getOpen()
    if (open === previous) {
      return
    }
    previous = open
    untrack(() => {
      cancelAnimationFrame(frame)
      controller?.abort()
      if (open) {
        // Mounted ahead of the open through `setMounted` (an element painted before the
        // hydration): there is nothing to animate in.
        if (mounted && transitionStatus !== 'ending') {
          return
        }
        mounted = true
        transitionStatus = 'starting'
        frame = requestAnimationFrame(() => {
          flushStyles(getElement())
          transitionStatus = undefined
        })
        return
      }
      transitionStatus = 'ending'
      const element = getElement()
      const finish = () => {
        mounted = false
        transitionStatus = undefined
      }
      if (element) {
        controller = new AbortController()
        whenAnimationsFinished(element, finish, controller.signal)
      } else {
        finish()
      }
    })
  })

  // `onDestroy` also runs at the end of a server render, where there is no frame to cancel.
  onDestroy(() => {
    if (frame) {
      cancelAnimationFrame(frame)
    }
    controller?.abort()
  })

  return {
    get mounted() {
      return mounted
    },
    get transitionStatus() {
      return transitionStatus
    },
    /** Mounts the element without the `'starting'` status, as upstream's `setMounted(true)`. */
    setMounted(value: boolean) {
      mounted = value
    },
  }
}

/** `data-starting-style` / `data-ending-style` for a state that carries a `transitionStatus`. */
export const transitionStatusMapping = {
  transitionStatus(value: TransitionStatus | 'idle'): Record<string, string> | null {
    if (value === 'starting') {
      return { 'data-starting-style': '' }
    }
    return value === 'ending' ? { 'data-ending-style': '' } : null
  },
}

export { getCombinedFieldValidityData, getFormError, hasFormError }
