import { afterEach, describe } from 'vitest'
import {
  TableOfContents,
  TableOfContentsList,
  TableOfContentsItem,
} from '../../solid/table-of-contents.tsx'
import {
  tableOfContentsClassName,
  tableOfContentsListClassName,
  tableOfContentsItemClassName,
} from '../../styles/table-of-contents.ts'
import { itRendersParts } from './parts.tsx'
import { cleanup } from './render.tsx'

afterEach(cleanup)

describe('TableOfContents', () => {
  itRendersParts([
    {
      name: 'TableOfContents',
      Component: TableOfContents,
      slot: 'table-of-contents',
      tag: 'nav',
      className: tableOfContentsClassName,
    },
    {
      name: 'TableOfContentsList',
      Component: TableOfContentsList,
      wrap: (child) => <TableOfContents>{child()}</TableOfContents>,
      slot: 'table-of-contents-list',
      tag: 'ul',
      className: tableOfContentsListClassName,
    },
    {
      name: 'TableOfContentsItem',
      Component: TableOfContentsItem,
      wrap: (child) => <TableOfContents>{child()}</TableOfContents>,
      slot: 'table-of-contents-item',
      tag: 'li',
      className: tableOfContentsItemClassName,
    },
  ])
})
