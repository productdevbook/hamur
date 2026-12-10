import { buttonPrimitive, buttonTags } from '@hamur/ui-core/button'
import { createBareParts } from '../primitive'
import { enableActions } from '@hamur/ui-core/action'

enableActions()

export interface ButtonState {
  /** Whether the button should ignore user interaction. */
  disabled: boolean
  /** Whether a `clickAction` run is pending. */
  pending?: boolean
  /** The reason the last `clickAction` run failed, until the next click starts. */
  actionError?: unknown
}

export const ButtonDataAttributes = {
  /** Present when the button is disabled. */
  disabled: 'data-disabled',
  /** Present while a `clickAction` run is pending. */
  pending: 'data-pending',
} as const

const parts = createBareParts(buttonPrimitive, buttonTags)

/** A button component that can be used to trigger actions. Renders a `<button>` element. */
export const Button = parts.Root
