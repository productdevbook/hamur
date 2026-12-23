import { getFormResetValue } from './form-controls'
import { mergeProps } from './props'
import type { Props } from './props'

export const DEFAULT_VALIDITY_STATE = {
  badInput: false,
  customError: false,
  patternMismatch: false,
  rangeOverflow: false,
  rangeUnderflow: false,
  stepMismatch: false,
  tooLong: false,
  tooShort: false,
  typeMismatch: false,
  valid: null,
  valueMissing: false,
}

export interface Ref<T> {
  current: T
}

export type FieldValidityState = Record<
  Exclude<keyof typeof DEFAULT_VALIDITY_STATE, 'valid'>,
  boolean
> & { valid: boolean | null }

export interface FieldValidityData {
  state: FieldValidityState
  error: string
  errors: string[]
  value: unknown
  initialValue: unknown
}

export interface FieldRootState {
  disabled: boolean
  touched: boolean
  dirty: boolean
  valid: boolean | null
  filled: boolean
  focused: boolean
}

export type FormValidationMode = 'onSubmit' | 'onBlur' | 'onChange'

export interface FormField {
  name: string | undefined
  validate: () => void
  validityData: FieldValidityData
  controlRef: Ref<HTMLElement | null>
  getValue: () => unknown
  capture?: (() => () => void) | undefined
}

export interface FormRegistry {
  fields: Map<string, FormField>
}

export type ValidateResult = string | string[] | null | void
export type FieldValidate = (
  value: unknown,
  formValues: Record<string, any>,
) => ValidateResult | Promise<ValidateResult>

export interface RegisteredInput {
  controlRef: Ref<HTMLElement | null>
  value: string | undefined
}
export type RegisteredInputs = Map<HTMLInputElement, RegisteredInput>

export const fieldValidityMapping = {
  valid(value: boolean | null): Record<string, string> | null {
    if (value === null) {
      return null
    }
    return value ? { 'data-valid': '' } : { 'data-invalid': '' }
  },
}

export function getCombinedFieldValidityData(
  validityData: FieldValidityData,
  invalid: boolean | undefined,
) {
  return {
    ...validityData,
    state: { ...validityData.state, valid: !invalid && validityData.state.valid },
  }
}

export function getFormError(errors: Record<string, string | string[]>, name: string | undefined) {
  return name && Object.hasOwn(errors, name) ? errors[name] : null
}

export function hasFormError(formError: string | string[] | null) {
  return !!(Array.isArray(formError) ? formError.length : formError)
}

const validityKeys = Object.keys(DEFAULT_VALIDITY_STATE) as Array<keyof ValidityState>

export function isEligibleInput(input: HTMLInputElement, formElement: HTMLFormElement | null) {
  if (input.matches(':disabled')) {
    return false
  }
  if (!formElement || input.form === formElement) {
    return true
  }
  // An unassociated portaled input still participates in contextual validation, unless an
  // explicit `form` attribute opts it out of the surrounding Form.
  return input.form === null && !input.hasAttribute('form')
}

function findRepresentativeInput(
  inputs: RegisteredInputs,
  formElement: HTMLFormElement | null,
): HTMLInputElement | null {
  let fallback: HTMLInputElement | null = null
  for (const input of inputs.keys()) {
    if (!isEligibleInput(input, formElement)) {
      continue
    }
    if (!input.validity.valid) {
      return input
    }
    fallback ??= input
  }
  return fallback
}

function makeState(customError: boolean): FieldValidityState {
  return { ...DEFAULT_VALIDITY_STATE, valid: !customError, customError }
}

function getNativeErrors(element: HTMLInputElement | null): string[] {
  return element && element.validationMessage ? [element.validationMessage] : []
}

export interface FieldValidationParams {
  formElement: HTMLFormElement | null
  form: FormRegistry
  setValidityData: (data: FieldValidityData) => void
  validate: FieldValidate
  validityData: FieldValidityData
  validationDebounceTime: number
  invalid: boolean
  markedDirtyRef: Ref<boolean>
  state: FieldRootState
  shouldValidateOnChange: () => boolean
  validationMode: FormValidationMode
  registeredFieldIdRef: Ref<string | undefined>
  controlId: string | null | undefined
}

/** Runs native and custom validation. `getParams` always returns the latest values. */
export class FieldValidation {
  readonly inputRef: Ref<HTMLInputElement | null> = { current: null }

  readonly registeredInputs: RegisteredInputs = new Map()

  private commitId = 0

  // Tracks the message installed by Base UI and the custom message it displaced.
  private customValidity: [element: HTMLInputElement, message: string, displaced: string] | null =
    null

  private timeout: ReturnType<typeof setTimeout> | undefined

  constructor(private readonly getParams: () => FieldValidationParams) {}

  registerInput = (element: HTMLInputElement, registration: RegisteredInput) => {
    this.registeredInputs.set(element, registration)
    return () => {
      this.registeredInputs.delete(element)
    }
  }

  getInputControl = () => {
    const element = findRepresentativeInput(this.registeredInputs, this.getParams().formElement)
    return (element && this.registeredInputs.get(element)?.controlRef.current) || null
  }

  dispose() {
    clearTimeout(this.timeout)
  }

  commit = async (value: unknown, revalidate = false): Promise<void> => {
    const params = this.getParams()
    const { validate, validityData, state, validationMode, invalid, markedDirtyRef } = params

    this.commitId += 1
    const commitId = this.commitId

    const updateRegisteredFieldValidity = (next: FieldValidityData, externalInvalid = invalid) => {
      const fieldId = params.registeredFieldIdRef.current ?? params.controlId
      if (fieldId == null) {
        return
      }
      const current = params.form.fields.get(fieldId)
      if (!current) {
        return
      }
      params.form.fields.set(fieldId, {
        ...current,
        validityData: getCombinedFieldValidityData(next, externalInvalid),
      })
    }

    const makeValidityData = (
      validityState: FieldValidityState,
      errorMessages: string[],
    ): FieldValidityData => {
      // `valueMissing` may be suppressed while the native message remains non-empty.
      const errors = validityState.valid === false ? errorMessages : []
      return {
        value,
        state: validityState,
        error: errors[0] ?? '',
        errors,
        initialValue: validityData.initialValue,
      }
    }

    const setCustomValidity = (element: HTMLInputElement, message: string) => {
      // Never reinstall a native constraint message as custom validity.
      const displaced = element.validity.customError ? element.validationMessage : ''
      const owned = message.replace(/\r\n?/g, '\n')
      element.setCustomValidity(owned)
      this.customValidity = [element, owned, displaced]
    }

    const clearCustomValidity = () => {
      const record = this.customValidity
      this.customValidity = null
      // Replacement transfers ownership; barred controls hide `validationMessage`.
      if (record && (!record[0].willValidate || record[0].validationMessage === record[1])) {
        record[0].setCustomValidity(record[2])
      }
    }

    const publish = (
      validityState: FieldValidityState,
      errorMessages: string[],
      externalInvalid?: boolean,
    ) => {
      const next = makeValidityData(validityState, errorMessages)
      updateRegisteredFieldValidity(next, externalInvalid)
      params.setValidityData(next)
    }

    const getState = (el: HTMLInputElement) => {
      const computed = {} as Record<keyof ValidityState, boolean>
      for (const key of validityKeys) {
        computed[key] = el.validity[key]
      }

      let hasOnlyValueMissingError = false
      for (const key of validityKeys) {
        if (key === 'valid') {
          continue
        }
        if (key === 'valueMissing' && computed[key]) {
          hasOnlyValueMissingError = true
        } else if (computed[key]) {
          return computed
        }
      }

      // Only make `valueMissing` mark the field invalid if it's been changed to reduce noise.
      if (hasOnlyValueMissingError && !markedDirtyRef.current) {
        computed.valid = true
        computed.valueMissing = false
      }
      return computed
    }

    // Only the last-mounted input wins `inputRef`, so validate against the registry instead.
    const resolveRepresentativeInput = () =>
      this.registeredInputs.size > 0
        ? findRepresentativeInput(this.registeredInputs, params.formElement)
        : this.inputRef.current

    let element = resolveRepresentativeInput()

    const refreshState = (): FieldValidityState => {
      element = resolveRepresentativeInput()
      // Barred controls expose no usable native constraint state.
      return element?.willValidate ? getState(element) : makeState(false)
    }

    if (revalidate) {
      if (state.valid !== false || !element) {
        return
      }

      if (!element.validity.valueMissing) {
        // The required value is now present; ignore stale external invalid state for this pass.
        clearCustomValidity()
        // Clearing can make another registered input with a custom error representative.
        const currentElement = resolveRepresentativeInput()
        const foreign = currentElement?.validity.customError ? getNativeErrors(currentElement) : []
        publish(makeState(foreign.length > 0), foreign, false)
        return
      }

      // A stale custom error can coexist with valueMissing, but defer any other native errors.
      for (const key of validityKeys) {
        if (
          key !== 'valid' &&
          key !== 'valueMissing' &&
          key !== 'customError' &&
          element.validity[key]
        ) {
          return
        }
      }
    }

    clearTimeout(this.timeout)

    // Do not read Base UI's previous message back as a native constraint.
    clearCustomValidity()

    let nextState = refreshState()
    let validationErrors = getNativeErrors(element)

    const isValidatingOnChange = params.shouldValidateOnChange()

    // Native or externally set errors take precedence outside onChange validation.
    if (validationErrors.length === 0 || isValidatingOnChange) {
      const formValues: Record<string, any> = {}
      for (const field of params.form.fields.values()) {
        if (field.name) {
          formValues[field.name] = field.getValue()
        }
      }

      const resultOrPromise = validate(value, formValues)
      let result: ValidateResult

      if (
        typeof resultOrPromise === 'object' &&
        resultOrPromise !== null &&
        'then' in resultOrPromise
      ) {
        // Validity is unknown while the validator runs, so go neutral, but keep what must block
        // submission synchronously: native failures, and a previous custom error outside onSubmit.
        if (nextState.valid === false) {
          publish(nextState, validationErrors)
        } else if (validationMode === 'onSubmit' || !validityData.state.customError) {
          nextState.valid = null
          publish(nextState, validationErrors)
        }

        // A rejected validator keeps the previously published state.
        result = await resultOrPromise

        if (commitId !== this.commitId) {
          return
        }
        nextState = refreshState()
      } else {
        result = resultOrPromise
      }

      // Empty results and empty array entries are valid.
      validationErrors = result ? ([] as string[]).concat(result).filter(Boolean) : []

      if (validationErrors.length > 0) {
        nextState.valid = false
        nextState.customError = true
        // Keep custom errors for barred controls in field state only.
        if (element?.willValidate) {
          setCustomValidity(element, validationErrors.join('\n'))
        }
      } else {
        validationErrors = getNativeErrors(element)
      }
    }

    publish(nextState, validationErrors)
  }

  change = (value: unknown, cancelPending = false) => {
    clearTimeout(this.timeout)
    this.commitId += 1
    if (cancelPending) {
      return
    }

    const { shouldValidateOnChange, validationDebounceTime } = this.getParams()
    const validateOnChange = shouldValidateOnChange()

    if (validateOnChange && value !== '' && validationDebounceTime) {
      this.timeout = setTimeout(() => {
        this.commit(value)
      }, validationDebounceTime)
    } else {
      this.commit(value, !validateOnChange)
    }
  }
}

export function getValidationProps(
  getDescriptionProps: (props: Props) => Props,
  state: Pick<FieldRootState, 'valid' | 'disabled'>,
  disabled: boolean,
  externalProps: Props = {},
) {
  return mergeProps(
    getDescriptionProps(externalProps),
    state.valid === false && !state.disabled && !disabled ? { 'aria-invalid': true } : undefined,
  )
}

export interface FieldControlRegistration {
  controlRef: Ref<any>
  id: string | undefined
  name?: string | undefined
  getValue?: (() => unknown) | undefined
  value: unknown
  isDirty?: ((value: unknown, initialValue: unknown) => boolean) | undefined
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

export interface FieldRegistryParams {
  form: FormRegistry
  change: (value: unknown, cancelPending?: boolean) => void
  commit: (value: unknown) => void
  invalid: boolean
  markedDirtyRef: Ref<boolean>
  name: string | undefined
  setRegisteredFieldName: (name: string | undefined) => void
  registeredFieldIdRef: Ref<string | undefined>
  setInitialValue: (value: unknown) => void
  setDirty?: ((dirty: boolean) => void) | undefined
  validityData: FieldValidityData
}

/** Keeps a field's active control registered with its Form. */
export class FieldRegistry {
  private activeSource: symbol | null = null

  private registration: FieldControlRegistration | null = null

  private initialValueCaptured = false

  /** The registry of the Form it was last published to. */
  private fields: FormRegistry['fields'] | undefined

  constructor(private readonly getParams: () => FieldRegistryParams) {}

  getValueForForm = () => {
    const { registration } = this
    if (!registration) {
      return undefined
    }
    return registration.getValue ? registration.getValue() : registration.value
  }

  private getRegistrationValue(registration: FieldControlRegistration) {
    return registration.value === undefined ? this.getValueForForm() : registration.value
  }

  validate = () => {
    const { commit, markedDirtyRef, validityData } = this.getParams()
    const { registration } = this
    markedDirtyRef.current = true
    commit(registration ? this.getRegistrationValue(registration) : validityData.value)
  }

  /** Publishes the current registration. Runs after field state changes. */
  sync(updateRegisteredName = false) {
    const { registration } = this
    if (!registration || !registration.id) {
      return
    }
    const { form, name, invalid, validityData, setRegisteredFieldName } = this.getParams()
    if (updateRegisteredName) {
      setRegisteredFieldName(name ? undefined : registration.name)
    }
    if (this.fields !== form.fields) this.fields?.delete(registration.id)
    this.fields = form.fields
    form.fields.set(registration.id, {
      getValue: this.getValueForForm,
      name: name ?? registration.name,
      controlRef: registration.controlRef,
      validityData: getCombinedFieldValidityData(validityData, invalid),
      validate: this.validate,
      capture: this.capture,
    })
  }

  private setBaseline(value: unknown) {
    const { setInitialValue, setDirty } = this.getParams()
    const { registration } = this
    setInitialValue(value)
    if (!registration) return
    const { isDirty = isFieldValueDirty } = registration
    setDirty?.(isDirty(this.getRegistrationValue(registration), value))
  }

  capture = () => {
    const { registration } = this
    if (!registration) return () => {}
    const value = this.getRegistrationValue(registration)
    return () => this.setBaseline(value)
  }

  followReset(form: HTMLFormElement): unknown {
    const { registration } = this
    const control = registration?.controlRef.current as HTMLInputElement | null | undefined
    if (!registration || registration.value !== undefined || !control) return undefined
    if (!('defaultValue' in control) || control.form !== form) return undefined
    this.setBaseline(getFormResetValue(control))
    return control.value
  }

  delete(id = this.registration?.id) {
    if (id) {
      this.getParams().form.fields.delete(id)
    }
  }

  register = (source: symbol, registration: FieldControlRegistration | undefined) => {
    const params = this.getParams()

    if (!registration) {
      if (this.activeSource === source) {
        this.activeSource = null
        params.change(undefined, true)
        this.delete()
        this.registration = null
        params.setRegisteredFieldName(undefined)
        params.registeredFieldIdRef.current = undefined
      }
      return
    }

    const previousId = this.registration?.id
    const previousSource = this.activeSource

    // Drop work owned by a replaced control, but not on first registration.
    if (previousSource && previousSource !== source) {
      params.change(undefined, true)
    }

    this.activeSource = source
    this.registration = registration
    if (!params.name) {
      params.setRegisteredFieldName(registration.name)
    }
    params.registeredFieldIdRef.current = registration.id

    if (previousId && previousId !== registration.id) {
      this.delete(previousId)
    }

    // The baseline belongs to the field, not to a control instance.
    if (!this.initialValueCaptured) {
      this.initialValueCaptured = true
      params.setInitialValue(this.getRegistrationValue(registration))
    }

    this.sync()
  }
}

/** Assigns focus ownership so only the control that took focus can release the field. */
export function createFieldFocusTracker(
  getDisabled: () => boolean | undefined,
  owner: Ref<unknown>,
  setFocused: (focused: boolean) => void,
  onFocusedChange?: (focused: boolean) => void,
) {
  const track = (focused: boolean) => {
    // A disabled target can still be focused, but must not publish the focused styling.
    if (focused ? !getDisabled() : owner.current === track) {
      owner.current = focused && track
      onFocusedChange?.(focused)
      setFocused(focused)
    }
  }
  return track
}
