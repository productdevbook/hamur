import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import { afterEach, describe } from 'vitest'
import {
  ListDetail,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
} from '../../solid/list-detail.tsx'
import {
  listDetailClassName,
  listDetailListClassName,
  listDetailItemClassName,
  listDetailDetailClassName,
  listDetailTitleClassName,
  listDetailBackClassName,
} from '../../styles/list-detail.ts'
import { itRendersParts } from './parts.tsx'
import { cleanup } from './render.tsx'

afterEach(cleanup)

describe('ListDetail', () => {
  itRendersParts([
    {
      name: 'ListDetail',
      Component: (props: Parameters<typeof ListDetail>[0]) => (
        <ListDetail {...props}>
          <ListDetailList />
          <ListDetailDetail />
        </ListDetail>
      ),
      slot: 'list-detail',
      tag: 'div',
      className: listDetailClassName,
    },
    {
      name: 'ListDetailList',
      Component: ListDetailList,
      wrap: (child) => (
        <ListDetail>
          {child()}
          <ListDetailDetail />
        </ListDetail>
      ),
      slot: 'list-detail-list',
      tag: 'div',
      className: listDetailListClassName,
    },
    {
      name: 'ListDetailItem',
      Component: ListDetailItem,
      props: { value: 'a' },
      wrap: (child) => (
        <ListDetail>
          <ListDetailList>{child()}</ListDetailList>
          <ListDetailDetail />
        </ListDetail>
      ),
      slot: 'list-detail-item',
      tag: 'button',
      className: listDetailItemClassName,
    },
    {
      name: 'ListDetailDetail',
      Component: ListDetailDetail,
      wrap: (child) => (
        <ListDetail>
          <ListDetailList />
          {child()}
        </ListDetail>
      ),
      slot: 'list-detail-detail',
      tag: 'div',
      className: listDetailDetailClassName,
    },
    {
      name: 'ListDetailTitle',
      Component: ListDetailTitle,
      wrap: (child) => (
        <ListDetail>
          <ListDetailList />
          <ListDetailDetail>{child()}</ListDetailDetail>
        </ListDetail>
      ),
      slot: 'list-detail-title',
      tag: 'h2',
      className: listDetailTitleClassName,
    },
    {
      name: 'ListDetailBack',
      Component: ListDetailBack,
      wrap: (child) => (
        <ListDetail>
          <ListDetailList />
          <ListDetailDetail>{child()}</ListDetailDetail>
        </ListDetail>
      ),
      slot: 'list-detail-back',
      tag: 'button',
      className: cn(buttonVariants({ variant: 'outline', size: 'sm' }), listDetailBackClassName),
    },
  ])
})
