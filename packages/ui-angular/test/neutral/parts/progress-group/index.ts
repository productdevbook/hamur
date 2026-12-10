import {
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupItemLabel,
  ProgressGroupItemValue,
  ProgressGroupLabel,
  ProgressGroupRoot,
  ProgressGroupTrack,
  ProgressGroupValue,
} from '../../../../src/progress-group'
import type { PartDef } from '../../renderer'

export const ProgressGroup = {
  Root: { kind: 'part', directive: ProgressGroupRoot, tag: 'div', outputs: {} } satisfies PartDef,
  Label: {
    kind: 'part',
    directive: ProgressGroupLabel,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  Value: {
    kind: 'part',
    directive: ProgressGroupValue,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  Track: { kind: 'part', directive: ProgressGroupTrack, tag: 'div', outputs: {} } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: ProgressGroupIndicator,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Item: { kind: 'part', directive: ProgressGroupItem, tag: 'div', outputs: {} } satisfies PartDef,
  ItemLabel: {
    kind: 'part',
    directive: ProgressGroupItemLabel,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  ItemValue: {
    kind: 'part',
    directive: ProgressGroupItemValue,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
