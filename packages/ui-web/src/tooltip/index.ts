import {
  createTooltipHandle,
  TooltipHandle,
  tooltipPrimitive,
  tooltipTags,
} from '@hamur/ui-dom/tooltip'
import { instanceOf, parentOf } from '../internals/primitive'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { TooltipProvider } from './provider/index'

const PROVIDER = `${ELEMENT_PREFIX}-tooltip-provider`

/** The instance of the closest `<hamur-tooltip-provider>`, the delay group a trigger joins. */
function providerOf(host: Element) {
  for (let node = parentOf(host); node; node = parentOf(node))
    if (node.localName === PROVIDER) return instanceOf(node) ?? null
  return null
}

/** A popup that labels its trigger on hover and focus: `<hamur-tooltip>` and its parts. */
export const Tooltip: PopupEntry<
  typeof tooltipPrimitive,
  typeof tooltipTags,
  typeof TooltipHandle,
  typeof createTooltipHandle
> & { Provider: typeof TooltipProvider } = {
  ...definePopup(tooltipPrimitive, tooltipTags, {
    parts: { trigger: { options: (host) => ({ provider: providerOf(host) }) } },
  }),
  Provider: TooltipProvider,
  Handle: TooltipHandle,
  createHandle: createTooltipHandle,
}

export { TooltipHandle, createTooltipHandle }
