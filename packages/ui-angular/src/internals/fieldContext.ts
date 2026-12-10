import {
  DestroyRef,
  InjectionToken,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import { createFieldFocusTracker, DEFAULT_VALIDITY_STATE } from '@hamur/ui-core'
import type {
  FieldControlRegistration,
  FieldRootState,
  FieldValidation,
  FieldValidityData,
  FormValidationMode,
  Props,
  Ref,
} from '@hamur/ui-core'
import type { FieldApi, FieldContextValue } from '@hamur/ui-dom/field'
import { injectLabelable } from './labelable'
import type { Labelable } from './labelable'
import { derived, instanceOf } from './primitive'
import type { Root } from './primitive'

const INITIAL_VALIDITY_DATA = (): FieldValidityData => ({
  state: DEFAULT_VALIDITY_STATE,
  error: '',
  errors: [],
  value: null,
  initialValue: null,
})

/** The Field primitive's context as the controls read it: signals that follow the instance. */
export class FieldContext {
  readonly provided = true
  private readonly seen: Signal<{ context: FieldContextValue; nameProp: string | undefined }>
  private readonly context = computed(() => this.seen().context)
  readonly invalid = computed(() => this.context().invalid)
  readonly name = computed(() => this.context().name)
  /** The `name` prop alone: a name a control registered is not the Field's own. */
  readonly nameProp = computed(() => this.seen().nameProp)
  readonly disabled = computed(() => this.context().disabled)
  readonly validityData = computed(() => this.context().validityData)
  readonly validationMode = computed(() => this.context().validationMode)
  readonly state = computed(() => this.context().state)
  readonly dirty = computed(() => this.state().dirty)
  readonly touched = computed(() => this.state().touched)
  readonly filled = computed(() => this.state().filled)
  readonly focused = computed(() => this.state().focused)
  /** Stable, so a control may keep it: each member reads the current context. */
  readonly validation: FieldContextValue['validation']

  constructor(
    private readonly root: Root,
    readonly labelable: Labelable,
  ) {
    const seen = derived(root, (instance, tracker) => {
      // The inputs that reach the instance later (server renders run no watcher) end this result.
      root.options?.()
      const { state, options } = instance.view(tracker) as { state: object; options: Options }
      return { context: (instance.api as FieldApi).context(state, options), nameProp: options.name }
    })
    this.seen = computed(() => seen().value)
    const current = () => this.context().validation
    this.validation = {
      getValidationProps: (disabled, props) => current().getValidationProps(disabled, props),
      get inputRef() {
        return current().inputRef
      },
      get registeredInputs() {
        return current().registeredInputs
      },
      registerInput: (element, registration) => current().registerInput(element, registration),
      getInputControl: () => current().getInputControl(),
      commit: (value) => current().commit(value),
      change: (value, cancelPending) => current().change(value, cancelPending),
    }
  }

  get focusOwnerRef() {
    return this.context().focusOwnerRef
  }

  registerFieldControl(source: symbol, registration: FieldControlRegistration | undefined) {
    this.context().registerFieldControl(source, registration)
  }

  validate() {
    ;(instanceOf(this.root).api as FieldApi).validate()
  }

  shouldValidateOnChange() {
    return this.context().shouldValidateOnChange()
  }

  setValidityData(update: Parameters<FieldContextValue['setValidityData']>[0]) {
    this.context().setValidityData(update)
  }

  setTouched(value: boolean) {
    this.context().setTouched(value)
  }

  setDirty(value: boolean) {
    this.context().setDirty(value)
  }

  setFilled(value: boolean) {
    this.context().setFilled(value)
  }

  setFocused(value: boolean) {
    this.context().setFocused(value)
  }
}

type Options = { name?: string | undefined }

/** Stands in outside a Field: reads give the idle state, writes do nothing. */
export class NoField {
  readonly provided = false
  readonly invalid: Signal<boolean | undefined> = signal(undefined)
  readonly name: Signal<string | undefined> = signal(undefined)
  readonly nameProp: Signal<string | undefined> = signal(undefined)
  readonly validityData: Signal<FieldValidityData> = signal(INITIAL_VALIDITY_DATA())
  readonly disabled: Signal<boolean | undefined> = signal(undefined)
  readonly dirty = signal(false)
  readonly touched = signal(false)
  readonly filled = signal(false)
  readonly focused = signal(false)
  readonly focusOwnerRef: Ref<unknown> = { current: undefined }
  readonly validationMode: Signal<FormValidationMode> = signal<FormValidationMode>('onSubmit')
  readonly state: Signal<FieldRootState> = signal({
    disabled: false,
    valid: null,
    touched: false,
    dirty: false,
    filled: false,
    focused: false,
  })
  readonly labelable = injectLabelable()
  readonly validation = {
    inputRef: { current: null } as Ref<HTMLInputElement | null>,
    commit: (async () => {}) as FieldValidation['commit'],
    change: (() => {}) as FieldValidation['change'],
    getValidationProps: (_disabled: boolean, props: Props = {}) => props,
    registerInput: ((_element: HTMLInputElement) => () => {}) as FieldValidation['registerInput'],
    registeredInputs: new Map() as FieldValidation['registeredInputs'],
    getInputControl: (() => null) as FieldValidation['getInputControl'],
  }
  registerFieldControl(_source: symbol, _registration?: FieldControlRegistration) {}
  validate() {}
  setTouched(_value: boolean) {}
  setDirty(_value: boolean) {}
  setFilled(_value: boolean) {}
  setFocused(_value: boolean) {}
}

export type AnyFieldContext = FieldContext | NoField

export const FIELD_CONTEXT = new InjectionToken<FieldContext>('BaseUiFieldContext')

export function injectFieldContext(): AnyFieldContext
export function injectFieldContext(optional: false): FieldContext
export function injectFieldContext(optional = true): AnyFieldContext {
  const context = inject(FIELD_CONTEXT, { optional: true })
  if (context) {
    return context
  }
  if (!optional) {
    throw new Error(
      'Base UI: FieldRootContext is missing. Field parts must be placed within <Field.Root>.',
    )
  }
  return new NoField()
}

/** Tracks which control holds focus so a Field reports `focused` for exactly one. */
export function useFieldFocus(
  context: AnyFieldContext,
  getDisabled: () => boolean | undefined,
  target: () => Element | null,
) {
  const track = createFieldFocusTracker(
    () => untracked(getDisabled),
    context.focusOwnerRef,
    (focused) => context.setFocused(focused),
  )
  const reclaim = () => {
    const element = target()
    const root = element?.getRootNode() as Document | ShadowRoot | undefined
    if (root?.activeElement === element) {
      track(true)
    }
  }
  inject(DestroyRef).onDestroy(() => track(false))
  // A control that is disabled while focused gives up the focused state, and takes it back when enabled again.
  let initialized = false
  effect(() => {
    void getDisabled()
    untracked(() => {
      if (!initialized) {
        initialized = true
        return
      }
      track(false)
      queueMicrotask(reclaim)
    })
  })
  return { track, reclaim }
}
