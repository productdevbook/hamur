import { afterEach, describe } from 'vitest'
import {
  TableOfContents,
  TableOfContentsList,
  TableOfContentsItem,
} from '../../angular/table-of-contents/table-of-contents.ts'
import {
  tableOfContentsClassName,
  tableOfContentsListClassName,
  tableOfContentsItemClassName,
} from '../../styles/table-of-contents.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('TableOfContents', () => {
  itRendersParts([
    {
      name: 'TableOfContents',
      imports: [TableOfContents],
      template: `<nav uiTableOfContents class="mt-7"></nav>`,
      slot: 'table-of-contents',
      tag: 'nav',
      className: tableOfContentsClassName,
    },
    {
      name: 'TableOfContentsList',
      imports: [TableOfContents, TableOfContentsList],
      template: `<nav uiTableOfContents><ul uiTableOfContentsList class="mt-7"></ul></nav>`,
      slot: 'table-of-contents-list',
      tag: 'ul',
      className: tableOfContentsListClassName,
    },
    {
      name: 'TableOfContentsItem',
      imports: [TableOfContents, TableOfContentsItem],
      template: `<nav uiTableOfContents><li uiTableOfContentsItem class="mt-7"></li></nav>`,
      slot: 'table-of-contents-item',
      tag: 'li',
      className: tableOfContentsItemClassName,
    },
  ])
})
