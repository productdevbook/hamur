import {
  WheelPickerColumn,
  WheelPickerColumnLabel,
  WheelPickerIndicator,
  WheelPickerItem,
  WheelPickerRoot,
} from '../../../../src/wheel-picker'
import { converter } from '../../adapter'
import type { HostDef, PartDef } from '../../renderer'

const COLUMN = {
  kind: 'part',
  directive: WheelPickerColumn,
  tag: 'div',
  outputs: { onValueChange: ['valueChange', (event) => [event.value, event.details]] },
} satisfies PartDef

/** `Column` with a function child renders it for each of its `items`, as the template's `@for` does. */
const Column: HostDef = {
  kind: 'host',
  fn({ children, ...rest }: Record<string, any>) {
    return converter.build(COLUMN, rest, rest.items.map(children), null)
  },
}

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
  Column,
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
