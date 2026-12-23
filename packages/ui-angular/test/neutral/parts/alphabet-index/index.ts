import {
  AlphabetIndexRoot,
  AlphabetIndexSection,
  AlphabetIndexList,
  AlphabetIndexItem,
  AlphabetIndexBubble,
} from '../../../../src/alphabet-index'
import type { PartDef } from '../../renderer'

export const AlphabetIndex = {
  Root: {
    kind: 'part',
    directive: AlphabetIndexRoot,
    tag: 'div',
    outputs: { onValueChange: ['valueChange', (event) => [event.value, event.details]] },
  } satisfies PartDef,
  Section: {
    kind: 'part',
    directive: AlphabetIndexSection,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  List: {
    kind: 'part',
    directive: AlphabetIndexList,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Item: {
    kind: 'part',
    directive: AlphabetIndexItem,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Bubble: {
    kind: 'part',
    directive: AlphabetIndexBubble,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
