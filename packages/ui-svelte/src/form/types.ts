import type { FormSubmitEventDetails, FormValidationMode } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { FormSubmitEventDetails }
export type FormErrors = Record<string, string | string[]>

export interface FormActions {
  /** Validates every field, or the one named `fieldName`. */
  validate(fieldName?: string | undefined): void
}

export interface FormProps extends PartProps<Record<string, never>> {
  /** When validation runs. */
  validationMode?: FormValidationMode | undefined
  /** Errors from outside (such as the server), keyed by field `name`. */
  errors?: FormErrors | undefined
  /** Called instead of the native submit once every field is valid. */
  onFormSubmit?:
    | ((values: Record<string, unknown>, details: FormSubmitEventDetails) => void)
    | undefined
  onsubmit?: ((event: SubmitEvent) => void) | undefined
  /** A ref to imperative actions: `validate` validates every field, or the one named. */
  actionsRef?: { current: FormActions | null } | undefined
}

/** The generated Root takes the Form's props. */
export type FormRootProps = FormProps
