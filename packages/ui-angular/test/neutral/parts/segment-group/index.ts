import {
  SegmentGroupIndicator,
  SegmentGroupItem,
  SegmentGroupRoot,
} from '../../../../src/segment-group'
import type { PartDef } from '../../renderer'

export const SegmentGroup = {
  Root: {
    kind: 'part',
    directive: SegmentGroupRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Item: { kind: 'part', directive: SegmentGroupItem, tag: 'span', outputs: {} } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: SegmentGroupIndicator,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
