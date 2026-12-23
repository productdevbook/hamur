import {
  TableOfContentsItem,
  TableOfContentsLink,
  TableOfContentsList,
  TableOfContentsRoot,
} from '../../../../src/table-of-contents'
import type { PartDef } from '../../renderer'

export const TableOfContents = {
  Root: {
    kind: 'part',
    directive: TableOfContentsRoot,
    tag: 'nav',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
    },
  },
  List: {
    kind: 'part',
    directive: TableOfContentsList,
    tag: 'ul',
    outputs: {},
  },
  Item: {
    kind: 'part',
    directive: TableOfContentsItem,
    tag: 'li',
    outputs: {},
  },
  Link: {
    kind: 'part',
    directive: TableOfContentsLink,
    tag: 'a',
    outputs: {},
  },
} satisfies Record<string, PartDef>
