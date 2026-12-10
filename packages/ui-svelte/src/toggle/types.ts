import type {
  ActionDetails,
  ChangeEventDetails,
  ToggleActionState,
  ToggleState as CoreToggleState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type ToggleState = CoreToggleState & ToggleActionState

export type ToggleChangeEventReason = 'none'
export type ToggleChangeEventDetails = ChangeEventDetails<'none'>

export interface ToggleProps<Value extends string = string> extends PartProps<ToggleState> {
  /**
   * Whether the toggle button is currently pressed.
   * This is the controlled counterpart of `defaultPressed`.
   */
  pressed?: boolean | undefined
  /**
   * Whether the toggle button is initially pressed.
   * This is the uncontrolled counterpart of `pressed`.
   * @default false
   */
  defaultPressed?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /** Called when the pressed state changes. Call `details.cancel()` to keep the old state. */
  onPressedChange?: ((pressed: boolean, details: ToggleChangeEventDetails) => void) | undefined
  /**
   * An async function run after `onPressedChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the toggle shows the new value and has `data-pending`;
   * when it rejects, the toggle shows the last confirmed value again.
   */
  pressedChangeAction?:
    | ((pressed: boolean, details: ActionDetails<ToggleChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `pressedChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: ToggleChangeEventDetails) => void) | undefined
  /** A unique string that identifies the toggle when used inside a toggle group. */
  value?: Value | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export type ToggleRootProps<Value extends string = string> = ToggleProps<Value>
