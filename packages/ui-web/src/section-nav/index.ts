import {
  sectionNavItemPrimitive,
  sectionNavItemTags,
  sectionNavPrimitive,
  sectionNavTags,
} from '@hamur/ui-dom/section-nav'
import { defineParts } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { tagRole } from '../internals/text'

const authored = new WeakMap<Element, string | null>()

/** The author's `aria-current` on their `<a>` wins; `page` may be the server template's own. */
const authoredCurrent: PartHooks = {
  attrs(attrs, _, target) {
    if (!authored.has(target)) authored.set(target, target.getAttribute('aria-current'))
    const own = authored.get(target)
    return own == null || own === 'page' ? attrs : { ...attrs, 'aria-current': own }
  },
}

const root = defineParts(sectionNavPrimitive, sectionNavTags, {
  parts: { root: tagRole('navigation'), list: tagRole('list') },
})
// Each Item is an instance of its own; its parts are named as the Root's.
const item = defineParts(sectionNavItemPrimitive, sectionNavItemTags, {
  names: { root: 'hamur-section-nav-item', parts: 'hamur-section-nav' },
  parts: { root: tagRole('listitem'), link: authoredCurrent },
})

/**
 * The navigation of the sections: `<hamur-section-nav>` and its parts. A Link wraps your `<a>`.
 */
export const SectionNav = {
  Root: root.Root,
  List: root.List,
  Item: item.Root,
  Link: item.Link,
  Indicator: root.Indicator,
}
