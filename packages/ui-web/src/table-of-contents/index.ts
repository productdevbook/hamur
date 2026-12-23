import {
  tableOfContentsItemPrimitive,
  tableOfContentsItemTags,
  tableOfContentsPrimitive,
  tableOfContentsTags,
} from '@hamur/ui-dom/table-of-contents'
import { instanceOf, provideInstance } from '../internals/composite'
import { authorLabels } from '../internals/labels'
import { defineParts } from '../internals/primitive'
import { tagRole } from '../internals/text'

// The Root is defined first: an Item reads its Root's instance when it upgrades.
const root = defineParts(tableOfContentsPrimitive, tableOfContentsTags, {
  parts: {
    root: {
      ...tagRole('navigation'),
      options: authorLabels,
      bind: (_, instance, { host }) => provideInstance(host, instance),
    },
    list: tagRole('list'),
  },
})
// Each Item is an instance of its own; its parts are named as the Root's.
const item = defineParts(tableOfContentsItemPrimitive, tableOfContentsItemTags, {
  names: { root: 'hamur-table-of-contents-item', parts: 'hamur-table-of-contents' },
  parts: {
    root: {
      ...tagRole('listitem'),
      options: (host) => ({ root: instanceOf(host, 'table-of-contents') }),
    },
    // The `href` is the one the author wrote on the `<a>`, or on the part's element.
    link: {
      options: (host) => ({
        href:
          host.getAttribute('href') ?? host.firstElementChild?.getAttribute('href') ?? undefined,
      }),
    },
  },
})

/**
 * The links to the sections of the page: `<hamur-table-of-contents>` and its parts. A Link wraps
 * your `<a href="#id">`.
 */
export const TableOfContents = {
  Root: root.Root,
  List: root.List,
  Item: item.Root,
  Link: item.Link,
}
