import type {
  ActionDetails,
  ChangeEventDetails,
  CheckboxGroupActionState,
  FieldRootState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type CheckboxGroupChangeEventReason = 'none'
export type CheckboxGroupChangeEventDetails = ChangeEventDetails<'none'>

export interface CheckboxGroupState extends FieldRootState, CheckboxGroupActionState {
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
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: string[], details: ActionDetails<CheckboxGroupChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: CheckboxGroupChangeEventDetails) => void) | undefined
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
