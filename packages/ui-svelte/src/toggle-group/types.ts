import type {
  ActionDetails,
  ChangeEventDetails,
  ToggleGroupActionState,
  ToggleGroupState as CoreToggleGroupState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type ToggleGroupState = CoreToggleGroupState & ToggleGroupActionState

export type ToggleGroupChangeEventReason = 'none'
export type ToggleGroupChangeEventDetails = ChangeEventDetails<'none'>

export interface ToggleGroupProps<
  Value extends string = string,
> extends PartProps<ToggleGroupState> {
  /**
   * The pressed state of the toggle group represented by an array of
   * the values of all pressed toggle buttons.
   * This is the controlled counterpart of `defaultValue`.
   */
  value?: readonly Value[] | undefined
  /**
   * The pressed state of the toggle group represented by an array of
   * the values of all pressed toggle buttons.
   * This is the uncontrolled counterpart of `value`.
   */
  defaultValue?: readonly Value[] | undefined
  /** Called when the pressed states of the toggle group change. Call `details.cancel()` to keep the old value. */
  onValueChange?:
    | ((groupValue: Value[], details: ToggleGroupChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((groupValue: Value[], details: ActionDetails<ToggleGroupChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: ToggleGroupChangeEventDetails) => void) | undefined
  /**
   * Whether the toggle group should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /** @default 'horizontal' */
  orientation?: 'horizontal' | 'vertical' | undefined
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * When `false` only one item in the group can be pressed. If any item in
   * the group becomes pressed, the others will become unpressed.
   * When `true` multiple items can be pressed.
   * @default false
   */
  multiple?: boolean | undefined
}

export type ToggleGroupRootProps<Value extends string = string> = ToggleGroupProps<Value>
