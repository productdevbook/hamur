import { createComponent, createEffect, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { formPrimitive, formTags } from '@hamur/ui-core/form'
import type { FormApi } from '@hamur/ui-core/form'
import type {
  ActionDetails,
  FormSubmitEventDetails as CoreFormSubmitEventDetails,
  FormSubmitResult,
  FormValidationMode,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { FormRootContext } from '../internals/field'
import type { FormContext } from '../internals/field'
import { createParts, invoke, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { RefObject } from '../internals/refs'
import { createLive } from '../internals/state'

type Errors = Record<string, string | string[]>

const formRoot: RootCapability = (instance, _, props) => {
  const api = instance.api as FormApi
  const value = useSelect(instance, api.context)
  const context = Object.defineProperty(createLive(value), 'snapshot', {
    get: value,
    enumerable: true,
  }) as FormContext
  createEffect(
    () => props.actionsRef as RefObject<FormActions> | undefined,
    (actionsRef) => {
      if (actionsRef) actionsRef.current = { validate: api.validate }
    },
  )
  // The root's state is one constant object, so its commits do not reach the part's `watchProps`.
  // The fields publish their validity in effects of the same flush: the focus waits for them.
  createEffect(
    () => value().errors,
    () => queueMicrotask(api.commit),
  )
  return {
    props: merge({ noValidate: true }, omit(props, 'actionsRef', 'children', 'onSubmit'), {
      onSubmit: (event: SubmitEvent) =>
        api.submit(event, props.onSubmit && (() => invoke(props.onSubmit, event))),
      get children() {
        return createComponent(FormRootContext, {
          value: context,
          get children() {
            return props.children as JSX.Element
          },
        })
      },
    }),
  }
}

const parts = createParts(formPrimitive, formTags, formRoot)

/**
 * A native form element with consolidated error handling.
 * Renders a `<form>` element.
 *
 * Documentation: [Base UI Form](https://base-ui.com/react/components/form)
 */
export function Form<FormValues extends Record<string, any> = Record<string, any>>(
  props: FormProps<FormValues>,
): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export type FormSubmitEventReason = CoreFormSubmitEventDetails['reason']
export type FormSubmitEventDetails = CoreFormSubmitEventDetails

export type { FormValidationMode }

export interface FormActions {
  validate: (fieldName?: string | undefined) => void
}

export interface FormState {
  /** Whether a `submitAction` run is pending. */
  pending: boolean
  /** The reason the last `submitAction` run failed, until the next submit starts. */
  actionError: unknown
}

export interface FormProps<FormValues extends Record<string, any> = Record<string, any>>
  extends
    PartProps<FormState>,
    Omit<JSX.FormHTMLAttributes<HTMLFormElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Determines when the form should be validated.
   * The `validationMode` prop on `<Field.Root>` takes precedence over this.
   *
   * - `onSubmit` (default): validates the field when the form is submitted, afterwards fields will re-validate on change.
   * - `onBlur`: validates a field when it loses focus.
   * - `onChange`: validates the field on every change to its value.
   *
   * @default 'onSubmit'
   */
  validationMode?: FormValidationMode | undefined
  /**
   * Validation errors returned externally, typically after submission by a server or an async
   * validation function. This should be an object where keys correspond to the `name` attribute on
   * `<Field.Root>`, and values correspond to error(s) related to that field.
   */
  errors?: Errors | undefined
  /**
   * Event handler called when the form is submitted.
   * `preventDefault()` is called on the native event when used.
   */
  onFormSubmit?:
    | ((formValues: FormValues, eventDetails: FormSubmitEventDetails) => void)
    | undefined
  /**
   * An async function run after `onFormSubmit` with the form values and their details, which carry
   * a `signal`, once validation passed. It may return `{ errors }`, applied as the `errors` prop
   * is. While its promise is pending, the form has `data-pending` and ignores further submits.
   */
  submitAction?:
    | ((
        formValues: FormValues,
        eventDetails: ActionDetails<FormSubmitEventDetails>,
      ) => FormSubmitResult | void | Promise<FormSubmitResult | void>)
    | undefined
  /**
   * Called with the reason when `submitAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: FormSubmitEventDetails) => void) | undefined
  /**
   * A ref to imperative actions.
   *
   * - `validate`: Validates all fields when called. Optionally pass a field name to validate a single field.
   */
  actionsRef?: RefObject<FormActions> | undefined
}

export namespace Form {
  export type State = FormState
  export type Props<FormValues extends Record<string, any> = Record<string, any>> =
    FormProps<FormValues>
  export type Actions = FormActions
  export type SubmitEventReason = FormSubmitEventReason
  export type SubmitEventDetails = FormSubmitEventDetails
  export type ValidationMode = FormValidationMode
}
