'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import { checkboxGroupPrimitive } from '@hamur/ui-core/checkbox-group'
import { checkboxPrimitive, checkboxTags, isCheckboxDisabled } from '@hamur/ui-dom/checkbox'
import type { CheckboxApi } from '@hamur/ui-dom/checkbox'
import { createParts, holdWrites, instanceContext } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'
import type { FieldRootState } from '../../field/root/FieldRoot'
import { useFieldItemContext } from '../../field/item/FieldItemContext'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'

/** The group and the Field.Item the checkbox sits in reach the instance before its Field does. */
const checkboxControl: RootCapability = (instance, options, props) => {
  const group = React.useContext(instanceContext(checkboxGroupPrimitive))
  const item = useFieldItemContext()
  holdWrites(instance, () =>
    (instance.api as CheckboxApi).setParent(group ?? undefined, item.disabled),
  )
  // `|| undefined`: an empty `id` falls back to the scope's control id.
  const id = (options.id as string | undefined) || undefined
  return formControl(instance, { ...options, id, disabled: isCheckboxDisabled(instance) }, props)
}

export const parts = createParts(checkboxPrimitive, checkboxTags, checkboxControl)

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

/**
 * Represents the checkbox itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Checkbox](https://base-ui.com/react/components/checkbox)
 */
export const CheckboxRoot = parts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<CheckboxRoot.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface CheckboxRootState extends FieldRootState {
  /**
   * Whether the checkbox is currently ticked.
   */
  checked: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to tick or untick the checkbox.
   */
  readOnly: boolean
  /**
   * Whether the user must tick the checkbox before submitting a form.
   */
  required: boolean
  /**
   * Whether the checkbox is in a mixed state: neither ticked, nor unticked.
   */
  indeterminate: boolean
  /** Whether a `checkedChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `checkedChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface CheckboxRootProps
  extends
    NonNativeButtonProps,
    Omit<BaseUIComponentProps<'span', CheckboxRootState>, 'onChange' | 'value'> {
  /**
   * The id of the input element.
   */
  id?: string | undefined
  /**
   * Identifies the field when a form is submitted.
   * @default undefined
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the checkbox is rendered outside the form.
   */
  form?: string | undefined
  /**
   * Whether the checkbox is currently ticked.
   *
   * To render an uncontrolled checkbox, use the `defaultChecked` prop instead.
   * @default undefined
   */
  checked?: boolean | undefined
  /**
   * Whether the checkbox is initially ticked.
   *
   * To render a controlled checkbox, use the `checked` prop instead.
   * @default false
   */
  defaultChecked?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Event handler called when the checkbox is ticked or unticked.
   */
  onCheckedChange?:
    | ((checked: boolean, eventDetails: CheckboxRootChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onCheckedChange` with the new value and its details, which
   * carry a `signal`. While its promise is pending, the checkbox shows the new value and its parts
   * have `data-pending`; when it rejects, the checkbox shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  checkedChangeAction?:
    | ((
        checked: boolean,
        eventDetails: ActionDetails<CheckboxRootChangeEventDetails>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `checkedChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: CheckboxRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether the user should be unable to tick or untick the checkbox.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must tick the checkbox before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the checkbox is in a mixed state: neither ticked, nor unticked.
   * @default false
   */
  indeterminate?: boolean | undefined
  /**
   * A ref to access the hidden `<input>` element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
  /**
   * Whether the checkbox controls a group of child checkboxes.
   *
   * Must be used in a [Checkbox Group](https://base-ui.com/react/components/checkbox-group).
   * @default false
   */
  parent?: boolean | undefined
  /**
   * The value submitted with the form when the checkbox is unchecked.
   * By default, unchecked checkboxes do not submit any value, matching native checkbox behavior.
   */
  uncheckedValue?: string | undefined
  /**
   * The checkbox's value. Identifies it within a [Checkbox Group](https://base-ui.com/react/components/checkbox-group), falling back to `name` when omitted.
   * When submitting a form, a checked box submits `value`; with no `value`, it submits the native "on".
   */
  value?: string | undefined
}

export type CheckboxRootChangeEventReason = typeof REASONS.none
export type CheckboxRootChangeEventDetails =
  BaseUIChangeEventDetails<CheckboxRoot.ChangeEventReason>

export namespace CheckboxRoot {
  export type State = CheckboxRootState
  export type Props = CheckboxRootProps
  export type ChangeEventReason = CheckboxRootChangeEventReason
  export type ChangeEventDetails = CheckboxRootChangeEventDetails
}
