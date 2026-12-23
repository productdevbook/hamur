import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  tableOfContentsItemPrimitive,
  tableOfContentsItemTags,
  tableOfContentsPrimitive,
  tableOfContentsTags,
} from '@hamur/ui-dom/table-of-contents'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/table-of-contents/index'

const ROOT = tableOfContentsPrimitive as unknown as Primitive
const ITEM = tableOfContentsItemPrimitive as unknown as Primitive
const rootNames = (slot: string) => nameOf(ROOT.name)(slot)
/** The tree of `tableOfContentsTree`: Install with Options below it, and Usage. */
function tableOfContents(): WebBuilder {
  return {
    tags: {
      ...tableOfContentsTags,
      item: tableOfContentsItemTags.root,
      link: tableOfContentsItemTags.link,
    },
    nameOf: rootNames,
    authored: [...optionNames(ROOT), ...slotPropNames(ITEM)],
    properties: (props) => ({ [rootNames('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const at = partOf(instance, rootNames, tableOfContentsTags)
      const items: ReturnType<typeof serverInstance>[] = []
      const section = (id: string, label: string, below = '') => {
        const own = serverInstance(ITEM, { root: instance })
        items.push(own)
        const link = element(
          rootNames('link'),
          tableOfContentsItemTags.link,
          attributesOf(own, 'link', { href: `#${id}` }),
          label,
        )
        return element(
          rootNames('item'),
          tableOfContentsItemTags.root,
          attributesOf(own, 'root'),
          link + below,
        )
      }
      const html = element(
        rootNames('root'),
        tableOfContentsTags.root,
        attributesOf(instance, 'root'),
        at(
          'list',
          {},
          section('install', 'Install', at('list', {}, section('options', 'Options'))) +
            section('usage', 'Usage'),
        ),
        authoredOf(ROOT, props).attributes,
      )
      for (const each of items) each.destroy()
      instance.destroy()
      return html
    },
  }
}

export const tableOfContentsBuilders = (): Record<string, WebBuilder> => ({
  'table-of-contents': tableOfContents(),
})
