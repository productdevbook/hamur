import { swipeActionsPrimitive, swipeActionsTags } from '@hamur/ui-dom/swipe-actions'
import { keyOf } from '../internals/composite'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'

const keyed: PartHooks = { options: (host) => ({ key: keyOf(host) }) }

const parts: Elements<typeof swipeActionsPrimitive, typeof swipeActionsTags> = defineParts(
  swipeActionsPrimitive,
  swipeActionsTags,
  { parts: { actions: keyed, action: keyed, trigger: keyed } },
)

/**
 * A row whose Content swipes sideways over its actions: `<hamur-swipe-actions>` around a
 * `<hamur-swipe-actions-content>` and a `<hamur-swipe-actions-actions>` per side. Give the elements
 * `display: block`.
 */
export const SwipeActions = {
  Root: parts.Root,
  Content: parts.Content,
  Actions: parts.Actions,
  Action: parts.Action,
  Trigger: parts.Trigger,
}
