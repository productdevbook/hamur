'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import { checkboxGroupPrimitive, checkboxGroupTags } from '@hamur/ui-core/checkbox-group'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { CheckboxGroupFieldLink } from '@hamur/ui-dom/checkbox-group'
import { createParts, holdWrites, memo, rootId, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { FieldRootState } from '../field/root/FieldRoot'
import { useFieldRootContext } from '../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../internals/form-context/FormContext'
import { useLabelableContext } from '../internals/labelable-provider/LabelableContext'
import { NOOP } from '../internals/noop'
import type { BaseUIComponentProps } from '../internals/types'
import type { BaseUIChangeEventDetails } from '../internals/createBaseUIEventDetails'
import type { REASONS } from '../internals/reasons'

const linkOf = memo((instance: AnyInstance) => new CheckboxGroupFieldLink(instance))
const selectValue = (state: { value: string[] }) => state.value

/** The group is its Field's control: the link registers it once React committed its value. */
const groupField: RootCapability = (instance, _options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const link = linkOf(instance)
  const registerControlId =
    labelable.registerControlId === NOOP ? undefined : labelable.registerControlId
  const input = {
    id: (props.id as string | undefined) ?? `base-ui-${rootId(instance)}`,
    field,
    form,
    labelable: { ...labelable, registerControlId },
    scope: registerControlId,
  }
  holdWrites(instance, () => link.write(input))
  return { props, commit: () => link.sync(input), deps: [props.id, value, field, form, labelable] }
}

const parts = createParts(checkboxGroupPrimitive, checkboxGroupTags, groupField)
parts.Root.displayName = 'CheckboxGroup'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

/**
 * Provides a shared state to a series of checkboxes.
 *
 * Documentation: [Base UI Checkbox Group](https://base-ui.com/react/components/checkbox-group)
 */
export const CheckboxGroup = parts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<CheckboxGroup.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface CheckboxGroupState extends FieldRootState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface CheckboxGroupProps extends BaseUIComponentProps<'div', CheckboxGroupState> {
  /**
   * Names of the checkboxes in the group that should be ticked.
   *
   * To render an uncontrolled checkbox group, use the `defaultValue` prop instead.
   */
  value?: string[] | undefined
  /**
   * Names of the checkboxes in the group that should be initially ticked.
   *
   * To render a controlled checkbox group, use the `value` prop instead.
   */
  defaultValue?: string[] | undefined
  /**
   * Event handler called when a checkbox in the group is ticked or unticked.
   * Provides the new value as an argument.
   */
  onValueChange?:
    | ((value: string[], eventDetails: CheckboxGroupChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  valueChangeAction?:
    | ((
        value: string[],
        eventDetails: ActionDetails<CheckboxGroupChangeEventDetails>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: CheckboxGroupChangeEventDetails) => void)
    | undefined
  /**
   * Names of all checkboxes in the group. Use this when creating a parent checkbox.
   */
  allValues?: string[] | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export type CheckboxGroupChangeEventReason = typeof REASONS.none
export type CheckboxGroupChangeEventDetails =
  BaseUIChangeEventDetails<CheckboxGroup.ChangeEventReason>

export namespace CheckboxGroup {
  export type State = CheckboxGroupState
  export type Props = CheckboxGroupProps
  export type ChangeEventReason = CheckboxGroupChangeEventReason
  export type ChangeEventDetails = CheckboxGroupChangeEventDetails
}
