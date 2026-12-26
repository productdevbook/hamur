import { afterEach, describe } from 'vitest'
import {
  TableOfContents,
  TableOfContentsList,
  TableOfContentsItem,
} from '../../svelte/table-of-contents'
import {
  tableOfContentsClassName,
  tableOfContentsListClassName,
  tableOfContentsItemClassName,
} from '../../styles/table-of-contents.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './mount.ts'

afterEach(unmountAll)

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
      wrap: { Component: TableOfContents },
      slot: 'table-of-contents-list',
      tag: 'ul',
      className: tableOfContentsListClassName,
    },
    {
      name: 'TableOfContentsItem',
      Component: TableOfContentsItem,
      wrap: { Component: TableOfContents },
      slot: 'table-of-contents-item',
      tag: 'li',
      className: tableOfContentsItemClassName,
    },
  ])
})
