import {
  computed,
  getCurrentScope,
  inject,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  onUnmounted,
  onUpdated,
  provide,
  ref,
  shallowRef,
  useId,
  watch,
  watchEffect,
  watchPostEffect,
} from 'vue'
import type { ComputedRef, InjectionKey, Ref } from 'vue'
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
  FieldControlRegistration,
  FieldRootState,
  FieldValidityData,
  FormContextValue,
  FormRegistry,
  FormValidationMode,
  RegisteredInputs,
  Props,
  ReactiveHost,
  Ref as CoreRef,
} from '@hamur/ui-core'
import { whenAnimationsFinished } from '@hamur/ui-dom'
import { flushStyles } from '@hamur/ui-dom/popups/timeout'
import type { FieldApi, FieldScope } from '@hamur/ui-dom/field'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { FieldsetApi } from '@hamur/ui-core/fieldset'
import type { FormApi } from '@hamur/ui-core/form'
import { useOption } from './primitive'
import { deferWhileHydrating } from './server'

export type Getter<T> = () => T

/** The id a control generates for itself, as a plain string (no computed). */
export const useGeneratedId = () => `base-ui-${useId()}`

export function useBaseUiId(idProp?: Getter<string | undefined>) {
  const generated = `base-ui-${useId()}`
  return computed(() => idProp?.() ?? generated)
}

/**
 * Core's `ReactiveHost` for a component: cells are shallow refs, `schedule` runs after the next
 * flush, and cleanups run when the setup's scope is disposed. Vue has no public `untrack`; core's
 * untracked reads happen in setup or in a getter that already tracks the same values.
 */
export function useReactiveHost(): ReactiveHost {
  return {
    untrack: (fn) => fn(),
    onCleanup(fn) {
      if (getCurrentScope()) {
        onScopeDispose(fn)
      }
    },
    schedule(fn) {
      void nextTick(fn)
    },
    cell(initial) {
      const value = shallowRef(initial)
      return {
        get: () => value.value,
        set(next) {
          value.value = next
        },
      }
    },
  }
}

/**
 * Core's `createControllableState` on this component's host: the prop while controlled, the
 * internal value otherwise, with upstream's warnings under `name` and `state`.
 */
export function useControllableState<T>(
  controlled: Getter<T | undefined>,
  defaultValue: Getter<T>,
  name: string,
  state?: string,
) {
  return createControllableState(useReactiveHost(), {
    controlled,
    default: defaultValue,
    name,
    state,
  })
}

/** Runs after the DOM update, comparing against the last observed value. */
export function useValueChanged<T>(value: Getter<T>, onChange: (previous: T) => void) {
  watch(value, (_next, previous) => onChange(previous), { flush: 'post' })
}

/** Runs `effect` after the DOM updates when `deps` change, with a cleanup, like an effect. */
export function useEffectOn(
  deps: Getter<unknown[]>,
  effect: () => void | (() => void) | undefined | null,
  options: {
    /**
     * Run the cleanup on unmount after the DOM is removed, like a passive effect in React (a
     * layout effect's cleanup runs before it). Effects that read `isConnected` need this.
     */
    passive?: boolean
  } = {},
) {
  let cleanup: void | (() => void) | undefined | null
  let lastDeps: unknown[] | undefined
  const run = () => {
    const next = deps()
    // Refs set during mount also trigger the watcher, for the values the first run already saw.
    if (lastDeps?.length === next.length && next.every((v, i) => Object.is(v, lastDeps![i]))) {
      return
    }
    lastDeps = next
    cleanup?.()
    cleanup = effect()
  }
  onMounted(run)
  watch(deps, () => lastDeps && run(), { flush: 'post' })
  const runCleanup = () => cleanup?.()
  if (options.passive) {
    onUnmounted(runCleanup)
  } else {
    onBeforeUnmount(runCleanup)
  }
}

// Form

export interface FormContext {
  errors: ComputedRef<Record<string, string | string[]>>
  clearErrors(name: string | undefined): void
  elementRef: CoreRef<HTMLFormElement | null>
  form: FormRegistry
  validationMode: ComputedRef<FormValidationMode>
  submitCountRef: CoreRef<number>
}

export const FormKey: InjectionKey<FormContext> = Symbol('Form')

// One registry for every Field outside a Form, as React's default context: a Stepper outside a
// Form validates the Fields its Panels hold through it.
const defaultFormRegistry: FormRegistry = { fields: new Map() }

const defaultFormContext = (): FormContext => ({
  errors: computed(() => ({})),
  clearErrors() {},
  elementRef: { current: null },
  form: defaultFormRegistry,
  validationMode: computed(() => 'onSubmit'),
  submitCountRef: { current: 0 },
})

let sharedForm: FormContext | undefined
const standaloneForm = (): FormContext => {
  sharedForm ??= defaultFormContext()
  return { ...sharedForm, elementRef: { current: null }, submitCountRef: { current: 0 } }
}

export function useFormContext() {
  return inject(FormKey, standaloneForm, true)
}

// Labelable

export interface LabelableContext {
  controlId: ComputedRef<string | null | undefined>
  registerControlId(source: symbol, id: string | null | undefined): void
  resetControlId(): void
  labelId: Ref<string | undefined>
  messageIds: Ref<string[]>
  getDescriptionProps(props: Props): Props
  /**
   * Calls the listener after the provider rendered again. A sibling the controls cannot observe,
   * such as a native `<label for>`, may have mounted or unmounted in that render.
   */
  subscribeUpdated(listener: () => void): () => void
  provided: boolean
}

export const LabelableKey: InjectionKey<LabelableContext> = Symbol('Labelable')

export const defaultLabelableContext = (): LabelableContext => ({
  controlId: computed(() => undefined),
  registerControlId() {},
  resetControlId() {},
  labelId: ref(),
  messageIds: ref([]),
  getDescriptionProps: (props) => props,
  subscribeUpdated: () => () => {},
  provided: false,
})

let sharedLabelable: LabelableContext | undefined
const standaloneLabelable = (): LabelableContext => {
  sharedLabelable ??= defaultLabelableContext()
  return { ...sharedLabelable, labelId: ref(), messageIds: ref([]) }
}

export function useLabelableContext() {
  return inject(LabelableKey, standaloneLabelable, true)
}

export function provideLabelable() {
  const defaultId = useBaseUiId().value
  const parent = useLabelableContext()
  const controlIdState = ref<string | null | undefined>(defaultId)
  const labelId = ref<string>()
  const messageIds = ref<string[]>([])
  const registrations = new Map<symbol, string | null>()
  const updateListeners = new Set<() => void>()
  onUpdated(() => {
    for (const listener of updateListeners) {
      listener()
    }
  })

  const context: LabelableContext = {
    controlId: computed(() =>
      controlIdState.value === undefined ? defaultId : controlIdState.value,
    ),
    registerControlId(source, nextId) {
      if (nextId === undefined) {
        registrations.delete(source)
      } else {
        registrations.set(source, nextId)
      }
      controlIdState.value = pickControlId(registrations, controlIdState.value)
    },
    resetControlId() {
      if (registrations.size === 0) {
        controlIdState.value = defaultId
      }
    },
    labelId,
    messageIds,
    getDescriptionProps: (props) =>
      mergeDescribedBy(props, parent.messageIds.value, messageIds.value),
    subscribeUpdated(listener) {
      updateListeners.add(listener)
      return () => updateListeners.delete(listener)
    },
    provided: true,
  }
  provide(LabelableKey, context)
  return context
}

export function useLabelableId(params: {
  id?: Getter<string | null | undefined>
  enabled?: Getter<boolean>
}) {
  const { controlId, registerControlId, resetControlId, provided } = useLabelableContext()
  const defaultId = useBaseUiId().value
  const source = Symbol('control')
  let hasRegistered = false
  let hadExplicitId = false

  const unregister = () => {
    if (hasRegistered && provided) {
      hasRegistered = false
      registerControlId(source, undefined)
    }
  }

  const register = () =>
    watchEffect(
      () => {
        const id = params.id?.()
        const enabled = params.enabled?.() ?? true
        if (!enabled || !provided) {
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
          resetControlId()
          return
        }

        hasRegistered = true
        registerControlId(source, nextId)
      },
      { flush: 'sync' },
    )
  deferWhileHydrating(register)

  onBeforeUnmount(unregister)

  return computed(() => {
    const enabled = params.enabled?.() ?? true
    return (enabled ? controlId.value : undefined) ?? params.id?.() ?? defaultId
  })
}

export function useAriaLabelledBy(params: {
  explicit: Getter<string | undefined>
  labelId: Getter<string | undefined>
  source: CoreRef<HTMLElement | null>
  enabled: Getter<boolean>
  sourceId: Getter<string | undefined>
  ariaLabel: Getter<string | undefined>
}) {
  const fallback = ref<string>()
  const generated = useBaseUiId()
  const hasAriaLabel = () => Boolean(params.ariaLabel()?.trim())

  const refresh = () => {
    const sourceId = params.sourceId()
    fallback.value =
      params.explicit() || params.labelId() || hasAriaLabel() || !params.enabled()
        ? undefined
        : getAriaLabelledBy(params.source.current, sourceId ? `${sourceId}-label` : generated.value)
  }
  // Runs after every commit so DOM association changes are reflected, including the provider's:
  // a sibling label that mounted there does not render this component again.
  const { subscribeUpdated } = useLabelableContext()
  onMounted(refresh)
  onUpdated(refresh)
  onBeforeUnmount(subscribeUpdated(refresh))

  return computed(
    () => params.explicit() ?? (hasAriaLabel() ? undefined : params.labelId()) ?? fallback.value,
  )
}

export function useRegisteredLabelId(
  idProp: Getter<string | undefined>,
  setLabelId: (update: (current: string | undefined) => string | undefined) => void,
) {
  const id = useBaseUiId(idProp)
  // Upstream registers the label in an effect: the server markup has no label association.
  deferWhileHydrating(() =>
    watch(
      id,
      (next, _previous, onCleanup) => {
        setLabelId(() => next)
        onCleanup(() => setLabelId((current) => (current === next ? undefined : current)))
      },
      { immediate: true, flush: 'sync' },
    ),
  )
  return id
}

// Fieldset

export interface FieldsetContext {
  disabled: ComputedRef<boolean>
  legendId: Readonly<Ref<string | undefined>>
}

export const FieldsetKey: InjectionKey<FieldsetContext> = Symbol('Fieldset')

export const useFieldsetContext = () => inject(FieldsetKey, undefined)

// Field.Item

export const FieldItemKey: InjectionKey<{ disabled: () => boolean }> = Symbol('FieldItem')

/** The nearest `Field.Item`'s disabled state; never disabled outside one. */
export const useFieldItemContext = () => inject(FieldItemKey, { disabled: () => false }, false)

// Field

export interface FieldValidationApi {
  inputRef: CoreRef<HTMLInputElement | null>
  registeredInputs: RegisteredInputs
  registerInput: FieldValidation['registerInput']
  getInputControl: FieldValidation['getInputControl']
  commit: FieldValidation['commit']
  change: FieldValidation['change']
  getValidationProps(disabled: boolean, props?: Props): Props
}

export interface FieldContext {
  invalid: ComputedRef<boolean | undefined>
  name: ComputedRef<string | undefined>
  validityData: Readonly<Ref<FieldValidityData>>
  disabled: ComputedRef<boolean | undefined>
  setTouched(value: boolean): void
  setDirty(value: boolean): void
  setFilled(value: boolean): void
  setFocused(value: boolean): void
  focusOwnerRef: CoreRef<unknown>
  validationMode: ComputedRef<FormValidationMode>
  state: ComputedRef<FieldRootState>
  registerFieldControl(source: symbol, registration?: FieldControlRegistration): void
  validation: FieldValidationApi
  validate(): void
  provided: boolean
}

export const FieldKey: InjectionKey<FieldContext> = Symbol('Field')

export const defaultFieldContext = (): FieldContext => ({
  invalid: computed(() => undefined),
  name: computed(() => undefined),
  validityData: shallowRef({
    state: DEFAULT_VALIDITY_STATE,
    errors: [],
    error: '',
    value: '',
    initialValue: null,
  }),
  disabled: computed(() => undefined),
  setTouched() {},
  setDirty() {},
  setFilled() {},
  setFocused() {},
  focusOwnerRef: { current: undefined },
  validationMode: computed(() => 'onSubmit'),
  state: computed(() => ({
    disabled: false,
    valid: null,
    touched: false,
    dirty: false,
    filled: false,
    focused: false,
  })),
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

let sharedField: FieldContext | undefined
const standaloneField = (): FieldContext => {
  sharedField ??= defaultFieldContext()
  return {
    ...sharedField,
    focusOwnerRef: { current: undefined },
    validation: { ...sharedField.validation, inputRef: { current: null } },
  }
}

export function useFieldContext(optional = true) {
  const context = inject(FieldKey, standaloneField, true)
  if (!context.provided && !optional) {
    throw new Error(
      'Base UI: FieldRootContext is missing. Field parts must be placed within <Field.Root>.',
    )
  }
  return context
}

/** The contexts of a part outside every Field, Form and Fieldset, for a component's own controls. */
export function provideDefaultContexts() {
  provide(FieldKey, defaultFieldContext())
  provide(LabelableKey, defaultLabelableContext())
  provide(FormKey, standaloneForm())
  provide(FieldsetKey, undefined as never)
}

/** The Vue Field context over a Field instance: its `api.context`, followed. */
export function provideFieldContext(instance: AnyInstance) {
  const api = instance.api as FieldApi
  const value = useOption(instance, api.context)
  const get = () => value.value
  const first = get()
  const { validation } = first
  const context: FieldContext = {
    invalid: computed(() => get().invalid),
    name: computed(() => get().name),
    validityData: computed(() => get().validityData),
    disabled: computed(() => get().disabled),
    setTouched: first.setTouched,
    setDirty: first.setDirty,
    setFilled: first.setFilled,
    setFocused: first.setFocused,
    focusOwnerRef: first.focusOwnerRef,
    validationMode: computed(() => get().validationMode),
    state: computed(() => get().state),
    registerFieldControl: first.registerFieldControl,
    validation: {
      inputRef: validation.inputRef,
      registeredInputs: validation.registeredInputs,
      registerInput: validation.registerInput,
      getInputControl: validation.getInputControl,
      commit: validation.commit,
      change: validation.change,
      getValidationProps: (disabled, props) => get().validation.getValidationProps(disabled, props),
    },
    validate: api.validate,
    provided: true,
  }
  provide(FieldKey, context)
  return context
}

/** The Vue Form context over a Form instance. */
export function provideFormContext(instance: AnyInstance) {
  const value = useOption(instance, (instance.api as FormApi).context)
  const { elementRef, formRef, submitCountRef } = value.value
  const context: FormContext = {
    errors: computed(() => value.value.errors),
    clearErrors: (name) => value.value.clearErrors(name),
    elementRef,
    form: formRef.current,
    validationMode: computed(() => value.value.validationMode),
    submitCountRef,
  }
  provide(FormKey, context)
}

/** The Vue Fieldset context over a Fieldset instance. */
export function provideFieldsetContext(instance: AnyInstance) {
  const value = useOption(instance, (instance.api as FieldsetApi).context)
  provide(FieldsetKey, {
    disabled: computed(() => value.value.disabled),
    legendId: computed(() => value.value.legendId),
  })
}

/** What a Form gives the Fields of the Field primitive, from the Vue Form context. */
export function formOption(form: FormContext): FormContextValue {
  return {
    errors: form.errors.value,
    clearErrors: form.clearErrors,
    elementRef: form.elementRef,
    formRef: { current: form.form },
    validationMode: form.validationMode.value,
    submitCountRef: form.submitCountRef,
  }
}

const scopes = new WeakMap<LabelableContext, FieldScope>()

/** The labelable scope as the Field primitive reads it: the same object while its values are. */
export function scopeOf(labelable: LabelableContext): FieldScope {
  const { value: controlId } = labelable.controlId
  const { value: labelId } = labelable.labelId
  const last = scopes.get(labelable)
  if (last && last.controlId === controlId && last.labelId === labelId) return last
  const scope: FieldScope = {
    controlId,
    labelId,
    forAttribute: 'for',
    setLabelId: (update) => {
      labelable.labelId.value =
        typeof update === 'function' ? update(labelable.labelId.value) : update
    },
    setMessageIds: (update) => {
      labelable.messageIds.value = update(labelable.messageIds.value)
    },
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
  /**
   * Unregisters before the Field renders again, when `enabled` turns off. React's child effects
   * run before the Field's, so a control that follows the Field's `name` is gone by the time the
   * Field publishes its registration; Vue's post effects run parent first.
   */
  unregisterEarly?: boolean
}) {
  const { registerFieldControl } = useFieldContext()
  const source = Symbol('field-control')

  if (options.unregisterEarly) {
    watch(
      options.enabled,
      (enabled) => {
        if (!enabled) {
          registerFieldControl(source, undefined)
        }
      },
      { flush: 'pre' },
    )
  }

  watchPostEffect(() => {
    if (!options.enabled()) {
      registerFieldControl(source, undefined)
      return
    }
    registerFieldControl(source, {
      controlRef: options.controlRef,
      getValue: options.getValue,
      id: options.id(),
      name: options.name?.(),
      value: options.value(),
    })
  })

  onBeforeUnmount(() => registerFieldControl(source, undefined))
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
  onMounted(reclaim)
  watch(
    getDisabled,
    () => {
      track(false)
      reclaim()
    },
    { flush: 'post' },
  )
  onBeforeUnmount(() => track(false))
  return track
}

export function useFieldMessage(getId: Getter<string | undefined>, getEnabled: Getter<boolean>) {
  const { messageIds } = useLabelableContext()
  watch(
    [getId, getEnabled],
    ([id, enabled], _previous, onCleanup) => {
      if (!id || !enabled) {
        return
      }
      messageIds.value = messageIds.value.concat(id)
      onCleanup(() => {
        messageIds.value = messageIds.value.filter((item) => item !== id)
      })
    },
    { immediate: true, flush: 'sync' },
  )
}

export type TransitionStatus = 'starting' | 'ending' | undefined

/** Mounts while `rendered`, keeping the element until its exit animations finish. */
export function useTransitionStatus(
  getOpen: Getter<boolean>,
  getElement: Getter<HTMLElement | null>,
) {
  const mounted = ref(getOpen())
  const transitionStatus = ref<TransitionStatus>()
  let frame = 0
  let controller: AbortController | undefined

  watch(
    getOpen,
    (open) => {
      cancelAnimationFrame(frame)
      controller?.abort()
      if (open) {
        mounted.value = true
        transitionStatus.value = 'starting'
        frame = requestAnimationFrame(() => {
          flushStyles(getElement())
          transitionStatus.value = undefined
        })
        return
      }
      transitionStatus.value = 'ending'
      const element = getElement()
      const finish = () => {
        mounted.value = false
        transitionStatus.value = undefined
      }
      if (element) {
        controller = new AbortController()
        whenAnimationsFinished(element, finish, controller.signal)
      } else {
        finish()
      }
    },
    { flush: 'sync' },
  )

  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    controller?.abort()
  })

  return { mounted, transitionStatus }
}

export type IdleTransitionStatus = 'starting' | 'ending' | 'idle' | undefined

/**
 * The transition status of an element that measures itself, a Vue port of upstream's
 * `useTransitionStatus(open, true, true)`: `starting` for a frame after it opens, then `idle`; an
 * ending close waits a frame before `ending`. Unlike `useTransitionStatus`, the element stays
 * mounted until the caller reports its exit finished with `setMounted(false)`.
 */
export function useIdleTransitionStatus(getOpen: Getter<boolean>) {
  const mounted = shallowRef(getOpen())
  const transitionStatus = shallowRef<IdleTransitionStatus>(getOpen() ? 'idle' : undefined)
  let frame = 0

  watch(
    getOpen,
    (open) => {
      cancelAnimationFrame(frame)
      if (open) {
        const wasMounted = mounted.value
        mounted.value = true
        if (!wasMounted || transitionStatus.value !== 'idle') {
          transitionStatus.value = 'starting'
        }
        frame = requestAnimationFrame(() => {
          transitionStatus.value = 'idle'
        })
      } else if (mounted.value && transitionStatus.value !== 'ending') {
        frame = requestAnimationFrame(() => {
          transitionStatus.value = 'ending'
        })
      }
    },
    { flush: 'sync' },
  )

  function setMounted(next: boolean) {
    mounted.value = next
    // A close that finished has nothing left to animate.
    if (!next && !getOpen()) {
      cancelAnimationFrame(frame)
      if (transitionStatus.value === 'ending') {
        transitionStatus.value = undefined
      }
    }
  }

  onBeforeUnmount(() => cancelAnimationFrame(frame))

  return { mounted, setMounted, transitionStatus }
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
