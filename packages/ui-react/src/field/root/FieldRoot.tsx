'use client'
import * as React from 'react'
import { fieldPrimitive, fieldTags } from '@hamur/ui-dom/field'
import type { FieldApi } from '@hamur/ui-dom/field'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createParts, memo, usePart, useSelect } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { FieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import type { Form } from '../../form'
import { useFormContext } from '../../internals/form-context/FormContext'
import { LabelableProvider } from '../../internals/labelable-provider'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import type { LabelableContext } from '../../internals/labelable-provider/LabelableContext'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { FieldItemContext } from '../item/FieldItemContext'

interface FieldParts {
  instance: AnyInstance
  scope: LabelableContext
  itemDisabled: boolean
}

/** What a Field part reads: the Field's instance and the labelable scope it sits in. */
const FieldPartsContext = React.createContext<FieldParts | null>(null)

function useFieldParts() {
  const parts = React.useContext(FieldPartsContext)
  if (!parts) {
    throw new Error(
      'Base UI: FieldRootContext is missing. Field parts must be placed within <Field.Root>.',
    )
  }
  return parts
}

const apiOf = (instance: AnyInstance) => instance.api as FieldApi
const rootParts = memo((scope: LabelableContext) =>
  memo((instance: AnyInstance) => ({ instance, scope, itemDisabled: false })),
)

/** The Root's Field context, the parts' context and `actionsRef` (today's contracts). */
const fieldRoot: RootCapability = (instance, options, props) => {
  const { actionsRef, children, ...rest } = props as FieldRoot.Props & Record<string, unknown>
  const field = useSelect(instance, apiOf(instance).context) as unknown as FieldRootContext
  const parts = rootParts(options.labelable as LabelableContext)(instance)
  return {
    props: {
      ...rest,
      children: (
        <FieldPartsContext.Provider value={parts}>
          <FieldRootContext.Provider value={field}>{children}</FieldRootContext.Provider>
        </FieldPartsContext.Provider>
      ),
    },
    commit() {
      if (actionsRef) actionsRef.current = { validate: apiOf(instance).validate }
    },
    deps: [actionsRef],
  }
}

const Parts = createParts(fieldPrimitive, fieldTags, fieldRoot)
const Root = Parts.Root as unknown as React.FC<FieldRoot.Props & Record<string, unknown>>

function FieldRootInner(componentProps: FieldRoot.Props) {
  return (
    <Root
      {...componentProps}
      form={useFormContext()}
      fieldsetDisabled={useFieldsetRootContext(true)?.disabled}
      labelable={useLabelableContext()}
    />
  )
}

/**
 * Groups all parts of the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldRoot(componentProps: FieldRoot.Props) {
  return (
    <LabelableProvider>
      <FieldRootInner {...componentProps} />
    </LabelableProvider>
  )
}

/**
 * An accessible label that is automatically associated with the field control.
 * Renders a `<label>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldLabel(componentProps: FieldLabel.Props) {
  const { instance, scope, itemDisabled } = useFieldParts()
  const partKey = React.useId()
  const id = scope.labelId ?? componentProps.id ?? `base-ui-${partKey}`
  return usePart(
    instance,
    'label',
    { ...componentProps, id, scope, itemDisabled, partKey },
    'label',
  )
}

/**
 * A paragraph with additional information about the field.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldDescription(componentProps: FieldDescription.Props) {
  const { instance, scope, itemDisabled } = useFieldParts()
  const partKey = React.useId()
  const id = componentProps.id ?? `base-ui-${partKey}`
  return usePart(
    instance,
    'description',
    { ...componentProps, id, scope, itemDisabled, partKey },
    'p',
  )
}

function formatError(error: string | string[] | null | undefined): React.ReactNode {
  if (!Array.isArray(error)) return error
  return error.length > 1 ? (
    <ul>
      {error.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  ) : (
    error[0]
  )
}

/**
 * An error message displayed if the field control fails validation.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldError(componentProps: FieldError.Props) {
  const { instance, scope } = useFieldParts()
  const partKey = React.useId()
  const id = componentProps.id ?? `base-ui-${partKey}`
  const children =
    componentProps.children ??
    formatError(apiOf(instance).errorMessage(partKey, componentProps.match))
  return usePart(instance, 'error', { ...componentProps, id, scope, children, partKey }, 'div')
}

function FieldItemScope(props: { disabled: boolean | undefined; children: React.ReactNode }) {
  const parts = useFieldParts()
  const scope = useLabelableContext()
  const itemDisabled =
    useSelect(parts.instance, apiOf(parts.instance).isDisabled) || Boolean(props.disabled)
  const value = React.useMemo(
    () => ({ parts: { ...parts, scope, itemDisabled }, item: { disabled: itemDisabled } }),
    [parts, scope, itemDisabled],
  )
  return (
    <FieldItemContext.Provider value={value.item}>
      <FieldPartsContext.Provider value={value.parts}>{props.children}</FieldPartsContext.Provider>
    </FieldItemContext.Provider>
  )
}

/**
 * Groups individual items in a checkbox group or radio group with a label and description.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldItem(componentProps: FieldItem.Props) {
  const { instance } = useFieldParts()
  const partKey = React.useId()
  const children = (
    <LabelableProvider>
      <FieldItemScope disabled={componentProps.disabled}>{componentProps.children}</FieldItemScope>
    </LabelableProvider>
  )
  return usePart(instance, 'item', { ...componentProps, children, partKey }, 'div')
}

/**
 * Used to display a custom message based on the field's validity.
 * Requires `children` to be a function that accepts field validity state as an argument.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldValidity(props: FieldValidity.Props) {
  const { instance } = useFieldParts()
  const validity = useSelect(instance, apiOf(instance).validity) as FieldValidityState
  return <React.Fragment>{props.children(validity)}</React.Fragment>
}

export interface FieldValidityData {
  state: {
    badInput: boolean
    customError: boolean
    patternMismatch: boolean
    rangeOverflow: boolean
    rangeUnderflow: boolean
    stepMismatch: boolean
    tooLong: boolean
    tooShort: boolean
    typeMismatch: boolean
    valueMissing: boolean
    valid: boolean | null
  }
  error: string
  errors: string[]
  value: unknown
  initialValue: unknown
}

export interface FieldRootActions {
  validate: () => void
}

export interface FieldRootState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the field has been touched.
   */
  touched: boolean
  /**
   * Whether the field value has changed from its initial value.
   */
  dirty: boolean
  /**
   * Whether the field is valid.
   */
  valid: boolean | null
  /**
   * Whether the field has a value.
   */
  filled: boolean
  /**
   * Whether the field is focused.
   */
  focused: boolean
}

export interface FieldRootProps extends BaseUIComponentProps<'div', FieldRootState> {
  /**
   * Whether the component should ignore user interaction.
   * Takes precedence over the `disabled` prop on the `<Field.Control>` component.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   * Takes precedence over the `name` prop on the `<Field.Control>` component.
   */
  name?: string | undefined
  /**
   * A function for custom validation. Return a string or an array of strings with
   * the error message(s) if the value is invalid. Returning nothing, `null`, an empty
   * string, or an empty array means the value is valid.
   * Asynchronous functions are supported, but they do not prevent form submission
   * when using `validationMode="onSubmit"`.
   */
  validate?:
    | ((
        value: unknown,
        formValues: Form.Values,
      ) => string | string[] | null | void | Promise<string | string[] | null | void>)
    | undefined
  /**
   * Determines when the field should be validated.
   * This takes precedence over the `validationMode` prop on `<Form>`.
   *
   * - `onSubmit`: triggers validation when the form is submitted, and re-validates on change after submission.
   * - `onBlur`: triggers validation when the control loses focus.
   * - `onChange`: triggers validation on every change to the control value.
   *
   * @default 'onSubmit'
   */
  validationMode?: Form.ValidationMode | undefined
  /**
   * How long to wait between `validate` callbacks if
   * `validationMode="onChange"` is used. Specified in milliseconds.
   * @default 0
   */
  validationDebounceTime?: number | undefined
  /**
   * Whether the field is invalid.
   * Useful when the field state is controlled by an external library.
   */
  invalid?: boolean | undefined
  /**
   * Whether the field's value has been changed from its initial value.
   * Useful when the field state is controlled by an external library.
   */
  dirty?: boolean | undefined
  /**
   * Whether the field has been touched.
   * Useful when the field state is controlled by an external library.
   */
  touched?: boolean | undefined
  /**
   * A ref to imperative actions.
   * - `validate`: Validates the field when called.
   */
  actionsRef?: React.RefObject<FieldRoot.Actions | null> | undefined
}

export namespace FieldRoot {
  export type State = FieldRootState
  export type Props = FieldRootProps
  export type Actions = FieldRootActions
}

export interface FieldLabelState extends FieldRootState {}

export interface FieldLabelProps extends BaseUIComponentProps<'label', FieldLabelState> {
  /**
   * Whether the component renders a native `<label>` element when replacing it via the `render` prop.
   * Set to `false` if the rendered element is not a label (for example, `<div>`).
   *
   * This is useful to avoid inheriting label behaviors on `<button>` controls (such as `<Select.Trigger>` and `<Combobox.Trigger>`), including avoiding `:hover` on the button when hovering the label, and preventing clicks on the label from firing on the button.
   * @default true
   */
  nativeLabel?: boolean | undefined
}

export namespace FieldLabel {
  export type State = FieldLabelState
  export type Props = FieldLabelProps
}

export interface FieldDescriptionState extends FieldRootState {}

export interface FieldDescriptionProps extends BaseUIComponentProps<'p', FieldDescriptionState> {}

export namespace FieldDescription {
  export type State = FieldDescriptionState
  export type Props = FieldDescriptionProps
}

export interface FieldErrorState extends FieldRootState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface FieldErrorProps extends BaseUIComponentProps<'div', FieldErrorState> {
  /**
   * Determines whether to show the error message according to the field's
   * [ValidityState](https://developer.mozilla.org/en-US/docs/Web/API/ValidityState).
   * Specifying `true` will always show the error message, and lets external libraries
   * control the visibility.
   */
  match?: boolean | keyof ValidityState | undefined
}

export namespace FieldError {
  export type State = FieldErrorState
  export type Props = FieldErrorProps
}

export interface FieldItemState extends FieldRootState {}

export interface FieldItemProps extends BaseUIComponentProps<'div', FieldItemState> {
  /**
   * Whether the wrapped control should ignore user interaction.
   * The `disabled` prop on `<Field.Root>` takes precedence over this.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace FieldItem {
  export type State = FieldItemState
  export type Props = FieldItemProps
}

export interface FieldValidityState extends Omit<FieldValidityData, 'state'> {
  /**
   * The validity state.
   */
  validity: FieldValidityData['state']
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface FieldValidityProps {
  /**
   * A function that accepts the field validity state as an argument.
   *
   * ```jsx
   * <Field.Validity>
   *   {(validity) => {
   *     return <div>...</div>
   *   }}
   * </Field.Validity>
   * ```
   */
  children: (state: FieldValidityState) => React.ReactNode
}

export namespace FieldValidity {
  export type State = FieldValidityState
  export type Props = FieldValidityProps
}
