import {
  SliderControl,
  SliderIndicator,
  SliderLabel,
  SliderRoot,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from '../../../../src/slider'
import type { PartDef } from '../../renderer'

export const Slider = {
  Root: {
    kind: 'part',
    directive: SliderRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueCommitted: ['valueCommitted', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Label: { kind: 'part', directive: SliderLabel, tag: 'div', outputs: {} } satisfies PartDef,
  Value: { kind: 'part', directive: SliderValue, tag: 'output', outputs: {} } satisfies PartDef,
  Control: { kind: 'part', directive: SliderControl, tag: 'div', outputs: {} } satisfies PartDef,
  Track: { kind: 'part', directive: SliderTrack, tag: 'div', outputs: {} } satisfies PartDef,
  Thumb: { kind: 'part', directive: SliderThumb, tag: 'div', outputs: {} } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: SliderIndicator,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
