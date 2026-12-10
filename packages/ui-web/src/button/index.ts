import { buttonPrimitive, buttonTags } from '@hamur/ui-core/button'
import { defineParts } from '../internals/primitive'
import { enableActions } from '@hamur/ui-core/action'

enableActions()

export const ButtonDataAttributes = {
  /** Present when the button is disabled. */
  disabled: 'data-disabled',
} as const

/** A button that can be used to trigger actions: `<hamur-button>` around your `<button>`. */
export const Button = defineParts(buttonPrimitive, buttonTags).Root
