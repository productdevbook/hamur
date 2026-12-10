import type { SkipNavLinkState } from '@hamur/ui-core'
import { skipNavLinkPrimitive, skipNavLinkTags } from '@hamur/ui-dom/skip-nav-link'
import { createBareParts } from '../primitive'

export type { SkipNavLinkState }

/**
 * A link hidden until it is focused that moves the focus to the main content when activated.
 * Renders an `<a>` element.
 */
export const SkipNavLink = /* @__PURE__ */ createBareParts(skipNavLinkPrimitive, skipNavLinkTags, {
  props: {},
  // The href is always the target's fragment: an author's replaces nothing.
  setup: () => ({ attrs: ({ href: _href, ...rest }) => rest, after: () => [] }),
}).Root
