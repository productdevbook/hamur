import { DateFieldInput } from '../../../../src/date-field'
import {
  DateRangePickerClear,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerRoot,
  DateRangePickerSeparator,
} from '../../../../src/date-range-picker'
import { converter } from '../../adapter'
import type { HostDef, PartDef } from '../../renderer'
import { DATE_FIELD_PARTS } from '../date-field'
import { DATE_PICKER_PARTS, ROOT_OUTPUTS } from '../date-picker'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

const INPUT = part(DateRangePickerInput, 'div')
const INPUT_CONTENT = part(DateFieldInput, 'div')

/**
 * `DateRangePicker.Input`: upstream renders the field's root and the `DateField.Input` inside it,
 * with the children in the latter. A directive cannot create the inner element, so a template
 * writes it; here the host does.
 */
function InputHost(props: Record<string, any>) {
  const { children, ...rest } = props
  const content = converter.build(
    INPUT_CONTENT,
    {},
    children === undefined ? [] : [children].flat(),
    null,
  )
  return converter.build(INPUT, rest, [content], null)
}

export const DateRangePicker = {
  Root: { ...part(DateRangePickerRoot, 'div', ROOT_OUTPUTS), noElement: true } satisfies PartDef,
  Control: part(DateRangePickerControl, 'div'),
  Input: { kind: 'host', fn: InputHost } satisfies HostDef,
  Segment: DATE_FIELD_PARTS.Segment,
  Separator: part(DateRangePickerSeparator, 'span'),
  Clear: part(DateRangePickerClear, 'button'),
  ...DATE_PICKER_PARTS,
}
