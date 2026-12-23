import { DEFAULT_VALIDITY_STATE } from '@hamur/ui-core'
import type { FormContextValue } from '@hamur/ui-core'
import type { FieldContextValue, FieldScope } from './field'
import type { LabelableLike } from './primitive/fieldControl'

/** What a component gives the controls inside its boundary. Read again at each use. */
export interface FieldBoundaryGiven {
  readonly disabled?: boolean | undefined
  readonly invalid?: boolean | undefined
  /** The id of the element that labels the control. */
  readonly labelId?: string | undefined
  /** The ids of the elements that describe it: a hint, an error. */
  readonly descriptionIds?: readonly string[] | undefined
}

/** What a renderer provides in place of its Field, labelable scope, Form and Fieldset. */
export interface FieldBoundary {
  readonly field: FieldContextValue
  readonly labelable: FieldScope & LabelableLike & { readonly messageIds: string[] }
  readonly form: FormContextValue
  /** The Fieldset's `disabled`. */
  readonly fieldsetDisabled: undefined
}

const nothing = () => {}

/**
 * A scope for the controls a component renders for itself: they do not register with the Field or
 * Form around the component, and take neither its label nor its state. `given` names and describes
 * them instead, with no part in any form's validation. One per component, not shared.
 */
export function createFieldBoundary(given: FieldBoundaryGiven = {}): FieldBoundary {
  const describe = (own: unknown) =>
    [own, ...(given.descriptionIds ?? [])].filter(Boolean).join(' ') || undefined
  return {
    field: {
      get disabled() {
        return given.disabled
      },
      get invalid() {
        return given.invalid
      },
      name: undefined,
      validityData: {
        state: DEFAULT_VALIDITY_STATE,
        errors: [],
        error: '',
        value: '',
        initialValue: null,
      },
      setValidityData: nothing,
      setTouched: nothing,
      setDirty: nothing,
      setFilled: nothing,
      setFocused: nothing,
      focusOwnerRef: { current: undefined },
      validationMode: 'onSubmit',
      shouldValidateOnChange: () => false,
      get state() {
        return {
          disabled: Boolean(given.disabled),
          touched: false,
          dirty: false,
          valid: given.invalid ? false : null,
          filled: false,
          focused: false,
        }
      },
      registerFieldControl: nothing,
      validation: {
        getValidationProps: (_, props = {}) =>
          given.invalid ? { 'aria-invalid': true, ...props } : props,
        inputRef: { current: null },
        registeredInputs: new Map(),
        registerInput: () => nothing,
        getInputControl: () => null,
        commit: async () => {},
        change: nothing,
      },
    },
    labelable: {
      controlId: undefined,
      registerControlId: nothing,
      resetControlId: nothing,
      get labelId() {
        return given.labelId
      },
      setLabelId: nothing,
      get messageIds() {
        return [...(given.descriptionIds ?? [])]
      },
      setMessageIds: nothing,
      getDescriptionProps: (props: object) => {
        if (!given.descriptionIds?.length) return props as Record<string, unknown>
        const own = (props as Record<string, unknown>)['aria-describedby']
        return { ...props, 'aria-describedby': describe(own) }
      },
    },
    form: {
      errors: {},
      clearErrors: nothing,
      elementRef: { current: null },
      formRef: { current: { fields: new Map() } },
      validationMode: 'onSubmit',
      submitCountRef: { current: 0 },
    },
    fieldsetDisabled: undefined,
  }
}
