import {
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupItemLabel,
  MeterGroupItemValue,
  MeterGroupLabel,
  MeterGroupRoot,
  MeterGroupTrack,
  MeterGroupValue,
} from '../../../../src/meter-group'
import type { PartDef } from '../../renderer'

export const MeterGroup = {
  Root: { kind: 'part', directive: MeterGroupRoot, tag: 'div', outputs: {} } satisfies PartDef,
  Label: { kind: 'part', directive: MeterGroupLabel, tag: 'span', outputs: {} } satisfies PartDef,
  Value: { kind: 'part', directive: MeterGroupValue, tag: 'span', outputs: {} } satisfies PartDef,
  Track: { kind: 'part', directive: MeterGroupTrack, tag: 'div', outputs: {} } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: MeterGroupIndicator,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Item: { kind: 'part', directive: MeterGroupItem, tag: 'div', outputs: {} } satisfies PartDef,
  ItemLabel: {
    kind: 'part',
    directive: MeterGroupItemLabel,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  ItemValue: {
    kind: 'part',
    directive: MeterGroupItemValue,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
