import {
  createTooltipHandle,
  TooltipHandle,
  tooltipPrimitive,
  tooltipTags,
} from '@hamur/ui-dom/tooltip'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'
import { tooltipProviderOf } from '../internals/tooltip-provider'
import { TooltipProvider } from './provider/index'

/** A popup that labels its trigger on hover and focus: `<hamur-tooltip>` and its parts. */
export const Tooltip: PopupEntry<
  typeof tooltipPrimitive,
  typeof tooltipTags,
  typeof TooltipHandle,
  typeof createTooltipHandle
> & { Provider: typeof TooltipProvider } = {
  ...definePopup(tooltipPrimitive, tooltipTags, {
    parts: { trigger: { options: (host) => ({ provider: tooltipProviderOf(host) }) } },
  }),
  Provider: TooltipProvider,
  Handle: TooltipHandle,
  createHandle: createTooltipHandle,
}

export { TooltipHandle, createTooltipHandle }
