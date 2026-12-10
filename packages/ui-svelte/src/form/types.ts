import type {
  ActionDetails,
  FormSubmitEventDetails,
  FormSubmitResult,
  FormValidationMode,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { FormSubmitEventDetails }
export type FormErrors = Record<string, string | string[]>

export interface FormActions {
  /** Validates every field, or the one named `fieldName`. */
  validate(fieldName?: string | undefined): void
}

export interface FormState {
  /** Whether a `submitAction` run is pending. */
  pending: boolean
  /** The reason the last `submitAction` run failed, until the next submit starts. */
  actionError: unknown
}

export interface FormProps extends PartProps<FormState> {
  /** When validation runs. */
  validationMode?: FormValidationMode | undefined
  /** Errors from outside (such as the server), keyed by field `name`. */
  errors?: FormErrors | undefined
  /** Called instead of the native submit once every field is valid. */
  onFormSubmit?:
    | ((values: Record<string, unknown>, details: FormSubmitEventDetails) => void)
    | undefined
  /**
   * An async function run after `onFormSubmit` with the form values and their details, which carry
   * a `signal`, once validation passed. It may return `{ errors }`, applied as the `errors` prop
   * is. While its promise is pending, the form has `data-pending` and ignores further submits.
   */
  submitAction?:
    | ((
        values: Record<string, unknown>,
        details: ActionDetails<FormSubmitEventDetails>,
      ) => FormSubmitResult | void | Promise<FormSubmitResult | void>)
    | undefined
  /** Called with the reason when `submitAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: FormSubmitEventDetails) => void) | undefined
  onsubmit?: ((event: SubmitEvent) => void) | undefined
  /** A ref to imperative actions: `validate` validates every field, or the one named. */
  actionsRef?: { current: FormActions | null } | undefined
}

/** The generated Root takes the Form's props. */
export type FormRootProps = FormProps
