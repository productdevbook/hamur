'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import { formPrimitive, formTags } from '@hamur/ui-core/form'
import type { FormApi, FormSubmitResult } from '@hamur/ui-core/form'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { BaseUIGenericEventDetails } from '../internals/createBaseUIEventDetails'
import type { REASONS } from '../internals/reasons'
import type { BaseUIComponentProps } from '../internals/types'
import { FormContext } from '../internals/form-context/FormContext'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

/**
 * The Form context its Fields read, the submit that validates before the user's `onSubmit`, and
 * `actionsRef` (today's contracts); `noValidate` unless the author sets it.
 */
const formRoot: RootCapability = (instance, _, props) => {
  const { actionsRef, children, onSubmit, ...rest } = props as FormProps
  const api = instance.api as FormApi
  const context = useSelect(instance, api.context) as unknown as FormContext
  return {
    props: {
      noValidate: true,
      ...rest,
      onSubmit: (event: Parameters<NonNullable<FormProps['onSubmit']>>[0]) =>
        api.submit(event.nativeEvent, onSubmit && (() => onSubmit(event))),
      children: <FormContext.Provider value={context}>{children}</FormContext.Provider>,
    },
    commit() {
      if (actionsRef) actionsRef.current = { validate: api.validate }
    },
    deps: [actionsRef],
  }
}

/**
 * A native form element with consolidated error handling.
 * Renders a `<form>` element.
 *
 * Documentation: [Base UI Form](https://base-ui.com/react/components/form)
 */
export const Form = createParts(formPrimitive, formTags, formRoot).Root as unknown as {
  <FormValues extends Record<string, any> = Record<string, any>>(
    props: Form.Props<FormValues> & {
      ref?: React.Ref<HTMLFormElement> | undefined
    },
  ): React.JSX.Element
}

export type FormSubmitEventReason = typeof REASONS.none
export type FormSubmitEventDetails = BaseUIGenericEventDetails<Form.SubmitEventReason>

export type FormValidationMode = 'onSubmit' | 'onBlur' | 'onChange'

export interface FormActions {
  validate: (fieldName?: string | undefined) => void
}

export interface FormState {
  /**
   * Whether a `submitAction` run is pending.
   */
  pending: boolean
  /**
   * The reason the last `submitAction` run failed, until the next submit starts.
   */
  actionError: unknown
}

export interface FormProps<
  FormValues extends Record<string, any> = Record<string, any>,
> extends BaseUIComponentProps<'form', FormState, React.ComponentPropsWithRef<'form'>> {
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
   * Validation errors returned externally, typically after submission by a server or a form action.
   * This should be an object where keys correspond to the `name` attribute on `<Field.Root>`,
   * and values correspond to error(s) related to that field.
   */
  errors?: FormContext['errors'] | undefined
  /**
   * Event handler called when the form is submitted.
   * `preventDefault()` is called on the native submit event when used.
   */
  onFormSubmit?:
    | ((formValues: FormValues, eventDetails: Form.SubmitEventDetails) => void)
    | undefined
  /**
   * An async function run after `onFormSubmit` with the form values and their details, which
   * carry a `signal`, once validation passed. It may return `{ errors }`, applied as the `errors`
   * prop is. While its promise is pending, the form has `data-pending` and ignores further
   * submits. It runs inside `startTransition`.
   */
  submitAction?:
    | ((
        formValues: FormValues,
        eventDetails: ActionDetails<Form.SubmitEventDetails>,
      ) => FormSubmitResult | void | Promise<FormSubmitResult | void>)
    | undefined
  /**
   * Called with the reason when `submitAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: Form.SubmitEventDetails) => void) | undefined
  /**
   * A ref to imperative actions.
   * - `validate`: Validates all fields when called. Optionally pass a field name to validate a single field.
   * @example
   * ```tsx
   * // validate all fields
   * actionsRef.current?.validate();
   *
   * // validate one field
   * actionsRef.current?.validate('email');
   * ```
   */
  actionsRef?: React.RefObject<Form.Actions | null> | undefined
}

export namespace Form {
  export type Props<FormValues extends Record<string, any> = Record<string, any>> =
    FormProps<FormValues>
  export type State = FormState
  export type Actions = FormActions
  export type ValidationMode = FormValidationMode
  export type SubmitEventReason = FormSubmitEventReason
  export type SubmitEventDetails = FormSubmitEventDetails

  export type Values<FormValues extends Record<string, any> = Record<string, any>> = FormValues
}
