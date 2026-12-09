import { visuallyHiddenPrimitive, visuallyHiddenTags } from '@hamur/ui-core/visually-hidden'
import { defineParts } from '../internals/primitive'

export { visuallyHiddenCssText, visuallyHiddenStyle } from '@hamur/ui-core'

/** Content that is not painted, takes no room and stays in the accessibility tree: `<hamur-visually-hidden>`. */
export const VisuallyHidden = defineParts(visuallyHiddenPrimitive, visuallyHiddenTags).Root
