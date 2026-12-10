import { togglePrimitive, toggleTags } from '@hamur/ui-core/toggle'
import { createParts } from '../primitive'
import { toggleParent } from './toggleParent'

export interface ToggleState {
  /** Whether the toggle is currently pressed. */
  pressed: boolean
  /** Whether the toggle should ignore user interaction. */
  disabled: boolean
}

export const ToggleDataAttributes = {
  /** Present when the toggle button is pressed. */
  pressed: 'data-pressed',
  /** Present when the toggle is disabled. */
  disabled: 'data-disabled',
} as const

const parts = createParts(togglePrimitive, toggleTags, toggleParent)

/** A two-state button that can be on or off. Renders a `<button>` element. */
export const Toggle = parts.Root
