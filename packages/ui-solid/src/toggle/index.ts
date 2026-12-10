export { Toggle } from './Toggle'
export type {
  ToggleChangeEventDetails,
  ToggleChangeEventReason,
  ToggleProps,
  ToggleState,
} from './Toggle'

export const ToggleDataAttributes = {
  /** Present when the toggle button is pressed. */
  pressed: 'data-pressed',
  /** Present when the toggle is disabled. */
  disabled: 'data-disabled',
} as const
