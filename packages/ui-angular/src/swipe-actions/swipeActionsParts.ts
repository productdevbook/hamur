import { swipeActionsPrimitive } from '@hamur/ui-dom/swipe-actions'
import type { SwipeActionsApi, SwipeActionsRootActions } from '@hamur/ui-dom/swipe-actions'
import { newKey } from '../internals/ids'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** `open(side)` and `close()`, as `actionsRef` gives them. */
export function injectSwipeActionsRootActions(): SwipeActionsRootActions {
  const root = injectRoot(swipeActionsPrimitive)
  const actions = () => (instanceOf(root).api as unknown as SwipeActionsApi).actions
  return {
    open: (side) => actions().open(side),
    close: () => actions().close(),
  }
}

/** Actions, an Action and a Trigger are parts of their own key. */
export function injectSwipeActionsKeyed(_owner: object): PartHooks {
  const key = newKey()
  return { props: () => ({ key }) }
}
