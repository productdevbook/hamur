import {
  ListDetailRoot,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
  ListDetailEmpty,
} from '../../../../src/list-detail'
import type { PartDef } from '../../renderer'

export const ListDetail = {
  Root: {
    kind: 'part',
    directive: ListDetailRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onStackedChange: ['stackedChange', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  List: {
    kind: 'part',
    directive: ListDetailList,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Item: {
    kind: 'part',
    directive: ListDetailItem,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Detail: {
    kind: 'part',
    directive: ListDetailDetail,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Title: {
    kind: 'part',
    directive: ListDetailTitle,
    tag: 'h2',
    outputs: {},
  } satisfies PartDef,
  Back: {
    kind: 'part',
    directive: ListDetailBack,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Empty: {
    kind: 'part',
    directive: ListDetailEmpty,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
