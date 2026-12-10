import { directionProviderPrimitive, directionProviderTags } from '@hamur/ui-core/direction'
import { defineParts } from '../internals/primitive'

/** Sets the reading direction of the components inside: `<hamur-direction-provider>`. */
export const DirectionProvider = defineParts(directionProviderPrimitive, directionProviderTags).Root
