import {
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderRoot,
  AngleSliderThumb,
  AngleSliderValue,
} from '../../../../src/angle-slider'
import type { PartDef } from '../../renderer'

export const AngleSlider = {
  Root: {
    kind: 'part',
    directive: AngleSliderRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueCommitted: ['valueCommitted', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Label: { kind: 'part', directive: AngleSliderLabel, tag: 'div', outputs: {} } satisfies PartDef,
  Control: {
    kind: 'part',
    directive: AngleSliderControl,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: AngleSliderIndicator,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Marker: { kind: 'part', directive: AngleSliderMarker, tag: 'div', outputs: {} } satisfies PartDef,
  Thumb: { kind: 'part', directive: AngleSliderThumb, tag: 'div', outputs: {} } satisfies PartDef,
  Value: {
    kind: 'part',
    directive: AngleSliderValue,
    tag: 'output',
    outputs: {},
  } satisfies PartDef,
}
