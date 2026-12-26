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
} from '../../angular/list-detail/list-detail.ts'
import {
  listDetailClassName,
  listDetailListClassName,
  listDetailItemClassName,
  listDetailDetailClassName,
  listDetailTitleClassName,
  listDetailBackClassName,
} from '../../styles/list-detail.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('ListDetail', () => {
  itRendersParts([
    {
      name: 'ListDetail',
      imports: [ListDetail],
      template: `<div uiListDetail class="mt-7"></div>`,
      slot: 'list-detail',
      tag: 'div',
      className: listDetailClassName,
    },
    {
      name: 'ListDetailList',
      imports: [ListDetail, ListDetailList],
      template: `<div uiListDetail><div uiListDetailList class="mt-7"></div></div>`,
      slot: 'list-detail-list',
      tag: 'div',
      className: listDetailListClassName,
    },
    {
      name: 'ListDetailItem',
      imports: [ListDetail, ListDetailItem],
      template: `<div uiListDetail><button uiListDetailItem value="a" class="mt-7"></button></div>`,
      slot: 'list-detail-item',
      tag: 'button',
      className: listDetailItemClassName,
    },
    {
      name: 'ListDetailDetail',
      imports: [ListDetail, ListDetailDetail],
      template: `<div uiListDetail><div uiListDetailDetail class="mt-7"></div></div>`,
      slot: 'list-detail-detail',
      tag: 'div',
      className: listDetailDetailClassName,
    },
    {
      name: 'ListDetailTitle',
      imports: [ListDetail, ListDetailTitle],
      template: `<div uiListDetail><h2 uiListDetailTitle class="mt-7"></h2></div>`,
      slot: 'list-detail-title',
      tag: 'h2',
      className: listDetailTitleClassName,
    },
    {
      name: 'ListDetailBack',
      imports: [ListDetail, ListDetailBack],
      template: `<div uiListDetail><button uiListDetailBack class="mt-7"></button></div>`,
      slot: 'list-detail-back',
      tag: 'button',
      className: cn(buttonVariants({ variant: 'outline', size: 'sm' }), listDetailBackClassName),
    },
  ])
})
