import { listDetailPrimitive, listDetailTags } from '@hamur/ui-dom/list-detail'
import { changeEvents } from '../internals/events'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'

const parts: Elements<typeof listDetailPrimitive, typeof listDetailTags> = defineParts(
  listDetailPrimitive,
  listDetailTags,
  {
    parts: {
      root: { options: (host) => changeEvents(host, ['stacked']) },
      title: { attrs: (attrs) => ({ role: 'heading', 'aria-level': '2', ...attrs }) },
    },
  },
)

/**
 * A list beside the item it opens: `<hamur-list-detail>` and its parts. An Item and a Back wrap
 * your `<button>`, or your `<a>` with `native-button="false"`.
 */
export const ListDetail = {
  Root: parts.Root,
  List: parts.List,
  Item: parts.Item,
  Detail: parts.Detail,
  Title: parts.Title,
  Back: parts.Back,
  Empty: parts.Empty,
}
