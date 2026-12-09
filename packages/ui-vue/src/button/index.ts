import { buttonPrimitive, buttonTags } from '@hamur/ui-core/button'
import { createBareParts } from '../primitive'

export interface ButtonState {
  /** Whether the button should ignore user interaction. */
  disabled: boolean
}

export const ButtonDataAttributes = {
  /** Present when the button is disabled. */
  disabled: 'data-disabled',
} as const

const parts = createBareParts(buttonPrimitive, buttonTags)

/** A button component that can be used to trigger actions. Renders a `<button>` element. */
export const Button = parts.Root
