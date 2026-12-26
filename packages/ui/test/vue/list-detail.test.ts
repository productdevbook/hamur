import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import { h } from 'vue'
import { afterEach, describe } from 'vitest'
import {
  ListDetail,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
} from '../../vue/list-detail'
import {
  listDetailClassName,
  listDetailListClassName,
  listDetailItemClassName,
  listDetailDetailClassName,
  listDetailTitleClassName,
  listDetailBackClassName,
} from '../../styles/list-detail.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './mount.ts'

afterEach(unmountAll)

describe('ListDetail', () => {
  itRendersParts([
    {
      name: 'ListDetail',
      Component: ListDetail,
      slot: 'list-detail',
      tag: 'div',
      className: listDetailClassName,
    },
    {
      name: 'ListDetailList',
      Component: ListDetailList,
      wrap: (child) => h(ListDetail, null, () => child),
      slot: 'list-detail-list',
      tag: 'div',
      className: listDetailListClassName,
    },
    {
      name: 'ListDetailItem',
      Component: ListDetailItem,
      props: { value: 'a' },
      wrap: (child) => h(ListDetail, null, () => child),
      slot: 'list-detail-item',
      tag: 'button',
      className: listDetailItemClassName,
    },
    {
      name: 'ListDetailDetail',
      Component: ListDetailDetail,
      wrap: (child) => h(ListDetail, null, () => child),
      slot: 'list-detail-detail',
      tag: 'div',
      className: listDetailDetailClassName,
    },
    {
      name: 'ListDetailTitle',
      Component: ListDetailTitle,
      wrap: (child) => h(ListDetail, null, () => child),
      slot: 'list-detail-title',
      tag: 'h2',
      className: listDetailTitleClassName,
    },
    {
      name: 'ListDetailBack',
      Component: ListDetailBack,
      wrap: (child) => h(ListDetail, null, () => child),
      slot: 'list-detail-back',
      tag: 'button',
      className: cn(buttonVariants({ variant: 'outline', size: 'sm' }), listDetailBackClassName),
    },
  ])
})
