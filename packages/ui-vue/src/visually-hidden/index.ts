import type { VisuallyHiddenState } from '@hamur/ui-core'
import { visuallyHiddenPrimitive, visuallyHiddenTags } from '@hamur/ui-core/visually-hidden'
import { createBareParts } from '../primitive'

export type { VisuallyHiddenState }

export { visuallyHiddenCssText, visuallyHiddenStyle } from '@hamur/ui-core'

/**
 * Content that is not painted and takes no room in the layout, and stays in the accessibility tree.
 * Renders a `<span>` element.
 */
export const VisuallyHidden = /* @__PURE__ */ createBareParts(
  visuallyHiddenPrimitive,
  visuallyHiddenTags,
).Root
