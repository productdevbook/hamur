import { CompositeItem, CompositeRoot } from '../../../../src/composite'
import type { PartDef } from '../../renderer'

export const Composite = {
  Root: {
    kind: 'part',
    directive: CompositeRoot,
    tag: 'div',
    outputs: {
      onHighlightedIndexChange: ['highlightedIndexChange', (event) => [event.index, event.details]],
      onMapChange: ['mapChange', (map) => [map]],
    },
  } satisfies PartDef,
  Item: { kind: 'part', directive: CompositeItem, tag: 'div', outputs: {} } satisfies PartDef,
}
