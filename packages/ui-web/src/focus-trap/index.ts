import { focusTrapPrimitive, focusTrapTags } from '@hamur/ui-dom/focus-trap'
import { defineParts } from '../internals/primitive'
import { ownParts } from '../internals/own-parts'

export type {
  FocusTrapChangeEventDetails,
  FocusTrapChangeReason,
  FocusTrapInteractionType,
  FocusTrapState,
} from '@hamur/ui-core'

/**
 * Keeps keyboard focus inside its region while active: Tab and Shift+Tab wrap at the edges, Escape
 * asks to deactivate, and under `modal` the rest of the page is `inert`. `<hamur-focus-trap>`, which
 * adds its focus guards as its first and last children.
 */
export const FocusTrap = defineParts(focusTrapPrimitive, focusTrapTags, {
  parts: { root: ownParts('focus-trap', ['before-guard'], ['after-guard']) },
}).Root
