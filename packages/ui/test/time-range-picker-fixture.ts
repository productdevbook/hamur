import { expect } from 'vitest'
import * as picker from '../styles/date-picker.ts'
import * as range from '../styles/date-range-picker.ts'
import { cn } from '../styles/utils.ts'
import { expectClasses, expectField, slot, slots } from './time-picker-fixture.ts'

export const prefix = 'time-range-picker'

/** The closed field: two Inputs of segments with a dash between them, then Clear and Trigger. */
export function expectRangeField() {
  expectField(
    prefix,
    cn(picker.datePickerControlClassName, range.dateRangePickerControlClassName),
    range.dateRangePickerInputClassName,
  )
  const inputs = slots(`${prefix}-input`)
  expect(inputs).toHaveLength(2)
  expect(inputs[0].getAttribute('data-type')).toBe('start')
  expect(inputs[1].getAttribute('data-type')).toBe('end')
  const separator = slot(`${prefix}-separator`)!
  expectClasses(separator, range.dateRangePickerSeparatorClassName)
  expect(separator.textContent!.trim()).toBe('–')
}
