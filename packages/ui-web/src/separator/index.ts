import { separatorPrimitive, separatorTags } from '@hamur/ui-core/separator'
import { defineParts } from '../internals/primitive'

/** A separator element accessible to screen readers: `<hamur-separator>`. */
export const Separator = defineParts(separatorPrimitive, separatorTags).Root
