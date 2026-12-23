import {
  WheelPickerColumn,
  WheelPickerColumnLabel,
  WheelPickerIndicator,
  WheelPickerItem,
  WheelPickerRoot,
} from '../../../../src/wheel-picker'
import type { PartDef } from '../../renderer'

export const WheelPicker = {
  Root: {
    kind: 'part',
    directive: WheelPickerRoot,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  ColumnLabel: {
    kind: 'part',
    directive: WheelPickerColumnLabel,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Column: {
    kind: 'part',
    directive: WheelPickerColumn,
    tag: 'div',
    outputs: { onValueChange: ['valueChange', (event) => [event.value, event.details]] },
  } satisfies PartDef,
  Item: {
    kind: 'part',
    directive: WheelPickerItem,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: WheelPickerIndicator,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
