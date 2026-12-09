import {
  MeterIndicator,
  MeterLabel,
  MeterRoot,
  MeterTrack,
  MeterValue,
} from '../../../../src/meter'
import type { PartDef } from '../../renderer'

export const Meter = {
  Root: { kind: 'part', directive: MeterRoot, tag: 'div', outputs: {} } satisfies PartDef,
  Track: { kind: 'part', directive: MeterTrack, tag: 'div', outputs: {} } satisfies PartDef,
  Indicator: { kind: 'part', directive: MeterIndicator, tag: 'div', outputs: {} } satisfies PartDef,
  Value: { kind: 'part', directive: MeterValue, tag: 'span', outputs: {} } satisfies PartDef,
  Label: { kind: 'part', directive: MeterLabel, tag: 'span', outputs: {} } satisfies PartDef,
}
