import { gridListPrimitive, gridListTags } from '@hamur/ui-dom/grid-list'
import { addStatus } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { groupLabelHooks, keyed, rowHooks, rowPartHooks } from '../internals/rows'

const ROOT = `${ELEMENT_PREFIX}-grid-list`
const ITEM = `${ROOT}-item`
const inRow = rowPartHooks(ITEM)

const parts: Elements<typeof gridListPrimitive, typeof gridListTags> = defineParts(
  gridListPrimitive,
  gridListTags,
  {
    parts: {
      // The status region after the Root, which the five render; the direction of the page around it.
      root: {
        options: (host) => ({
          ...authorLabels(host),
          ...changeEvents(host, ['highlight']),
          direction: isRtl(host) ? 'rtl' : 'ltr',
        }),
        bind: (_, __, { host }) => addStatus(host, `${ROOT}-status`, 'after'),
      },
      item: rowHooks(`${ITEM}-content`),
      itemContent: inRow,
      itemText: inRow,
      itemDescription: inRow,
      itemIndicator: inRow,
      itemHandle: inRow,
      group: keyed,
      groupLabel: groupLabelHooks(`${ROOT}-group`),
      status: { rootOf: (host) => host.previousElementSibling },
    },
  },
)

type ElementClass = { new (): HTMLElement; prototype: HTMLElement }

/**
 * A list of rows that hold their own buttons, links and inputs: `<hamur-grid-list>` around
 * `<hamur-grid-list-item>`s, each with its one `<hamur-grid-list-item-content>` cell, followed by
 * its status region.
 */
export const GridList: Record<
  | 'Root'
  | 'Item'
  | 'ItemContent'
  | 'ItemText'
  | 'ItemDescription'
  | 'ItemIndicator'
  | 'ItemHandle'
  | 'Group'
  | 'GroupLabel'
  | 'Empty',
  ElementClass
> = {
  Root: parts.Root,
  Item: parts.Item,
  ItemContent: parts.ItemContent,
  ItemText: parts.ItemText,
  ItemDescription: parts.ItemDescription,
  ItemIndicator: parts.ItemIndicator,
  ItemHandle: parts.ItemHandle,
  Group: parts.Group,
  GroupLabel: parts.GroupLabel,
  Empty: parts.Empty,
}
