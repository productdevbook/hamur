import { skipNavLinkPrimitive, skipNavLinkTags } from '@hamur/ui-dom/skip-nav-link'
import { defineParts } from '../internals/primitive'

/** A link hidden until focused that moves the focus to the main content: `<hamur-skip-nav-link>` around an `<a>`. */
export const SkipNavLink = defineParts(skipNavLinkPrimitive, skipNavLinkTags).Root
