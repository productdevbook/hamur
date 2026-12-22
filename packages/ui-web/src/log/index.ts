import { logJumpLabel, logPrimitive, logTags } from '@hamur/ui-dom/log'
import { keyOf } from '../internals/composite'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { fallbackText } from '../internals/text'

const parts: Elements<typeof logPrimitive, typeof logTags> = defineParts(logPrimitive, logTags, {
  parts: {
    item: { options: (host) => ({ key: keyOf(host) }) },
    jumpToEnd: fallbackText((view) => logJumpLabel(view.state, view.options)),
  },
})

/**
 * Lines added at the end, such as a chat or live output: `<hamur-log>` and its parts. The
 * Viewport is the scroll container; name it with `aria-label` or `aria-labelledby`.
 */
export const Log = {
  Root: parts.Root,
  Viewport: parts.Viewport,
  Content: parts.Content,
  Item: parts.Item,
  JumpToEnd: parts.JumpToEnd,
  Status: parts.Status,
}
