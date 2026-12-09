import { tooltipProviderPrimitive, tooltipProviderTags } from '@hamur/ui-dom/tooltip'
import { defineParts } from '../../internals/primitive'
import type { Elements } from '../../internals/primitive'

/** The delay group of the tooltips inside: `<hamur-tooltip-provider>`. */
export const TooltipProvider: Elements<
  typeof tooltipProviderPrimitive,
  typeof tooltipProviderTags
>['Root'] = defineParts(tooltipProviderPrimitive, tooltipProviderTags).Root
