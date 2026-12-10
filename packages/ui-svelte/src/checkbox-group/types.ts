import type { ChangeEventDetails, FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type CheckboxGroupChangeEventReason = 'none'
export type CheckboxGroupChangeEventDetails = ChangeEventDetails<'none'>

export interface CheckboxGroupState extends FieldRootState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface CheckboxGroupProps extends PartProps<CheckboxGroupState> {
  /**
   * Names of the checkboxes in the group that should be ticked.
   * To render an uncontrolled checkbox group, use the `defaultValue` prop instead.
   */
  value?: string[] | undefined
  /**
   * Names of the checkboxes in the group that should be initially ticked.
   * To render a controlled checkbox group, use the `value` prop instead.
   */
  defaultValue?: string[] | undefined
  /**
   * Called when a checkbox in the group is ticked or unticked.
   * Provides the new value as an argument.
   */
  onValueChange?: ((value: string[], details: CheckboxGroupChangeEventDetails) => void) | undefined
  /** Names of all checkboxes in the group. Use this when creating a parent checkbox. */
  allValues?: string[] | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  id?: string | undefined
}

export type CheckboxGroupRootProps = CheckboxGroupProps
