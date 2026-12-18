import {
  bottomNavigationItemPrimitive,
  bottomNavigationItemTags,
  bottomNavigationPrimitive,
  bottomNavigationTags,
} from '@hamur/ui-dom/bottom-navigation'
import { defineParts } from '../internals/primitive'
import { tagRole } from '../internals/text'

const root = defineParts(bottomNavigationPrimitive, bottomNavigationTags, {
  parts: { root: tagRole('navigation'), list: tagRole('list') },
})
// Each Item is an instance of its own; its parts are named as the Root's.
const item = defineParts(bottomNavigationItemPrimitive, bottomNavigationItemTags, {
  names: { root: 'hamur-bottom-navigation-item', parts: 'hamur-bottom-navigation' },
  parts: { root: tagRole('listitem') },
})

/**
 * The navigation bar at the bottom of the screen: `<hamur-bottom-navigation>` and its parts. A
 * Link wraps your `<a>`.
 */
export const BottomNavigation = {
  Root: root.Root,
  List: root.List,
  Item: item.Root,
  Link: item.Link,
  Icon: item.Icon,
  Label: item.Label,
  Badge: item.Badge,
}
