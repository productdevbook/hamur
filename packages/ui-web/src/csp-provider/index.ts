import { cspProviderPrimitive, cspProviderTags } from '@hamur/ui-core/csp'
import { defineParts } from '../internals/primitive'

/** The Content Security Policy settings of the components inside: `<hamur-csp-provider>`. */
export const CSPProvider = defineParts(cspProviderPrimitive, cspProviderTags).Root
