import { expect } from 'vitest'
import { buttonVariants } from '../styles/button.ts'
import * as picker from '../styles/date-picker.ts'
import * as popover from '../styles/popover.ts'
import * as styles from '../styles/time-picker.ts'
import { cn } from '../styles/utils.ts'

export const extra = 'mt-7'

export const times = ['09:00', '10:00', '11:00']

const sorted = (classes: string) => [...new Set(classes.split(/\s+/).filter(Boolean))].toSorted()

const classesOf = (element: Element) => [...element.classList].toSorted()

export function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

export function slots(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

export function expectClasses(element: Element | null | undefined, className: string) {
  expect(element).toBeTruthy()
  expect(classesOf(element!)).toEqual(sorted(className))
}

/** The closed field: the Control with the app's class, its Input and editable segments, Clear and Trigger. */
export function expectField(prefix: string, control: string, input: string) {
  expectClasses(slot(`${prefix}-control`), cn(control, extra))
  const inputs = slots(`${prefix}-input`)
  expect(inputs.length).toBeGreaterThan(0)
  for (const element of inputs) expectClasses(element, input)
  const segments = slots(`${prefix}-segment`).filter((element) => element.tagName === 'INPUT')
  expect(segments.length).toBeGreaterThan(0)
  for (const element of segments) expectClasses(element, picker.datePickerSegmentClassName)
  expectClasses(
    slot(`${prefix}-clear`),
    cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), picker.datePickerClearClassName),
  )
  expectClasses(
    slot(`${prefix}-trigger`),
    cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), picker.datePickerTriggerClassName),
  )
  expect(document.querySelector('[role="dialog"]')).toBeNull()
}

export const optionValues = (prefix: string) =>
  slots(`${prefix}-option`).map((option) => option.getAttribute('data-value'))

/** The open popup around a List of three one-hour times, each Option with its class. */
export function expectList(prefix: string) {
  expectClasses(slot(`${prefix}-positioner`), popover.popoverContentPositionerClassName)
  expectClasses(
    slot(`${prefix}-popup`),
    cn(popover.popoverContentClassName, styles.timePickerPopupClassName),
  )
  const list = slot(`${prefix}-list`)!
  expectClasses(list, styles.timePickerListClassName)
  expect(list.getAttribute('role')).toBe('listbox')
  expect(optionValues(prefix)).toEqual(times)
  for (const option of slots(`${prefix}-option`)) {
    expectClasses(option, styles.timePickerOptionClassName)
    expect(option.getAttribute('role')).toBe('option')
  }
}

/** The open popup around two Columns, each with its label; every Option is in one of them. */
export function expectColumns(prefix: string) {
  expectClasses(slot(`${prefix}-columns`), styles.timePickerColumnsClassName)
  const columns = slots(`${prefix}-column`)
  expect(columns.map((column) => column.getAttribute('data-type'))).toEqual(['hour', 'minute'])
  for (const column of columns) {
    expectClasses(column, styles.timePickerColumnClassName)
    expect(column.getAttribute('role')).toBe('listbox')
    expect(column.querySelectorAll(`[data-slot="${prefix}-option"]`).length).toBeGreaterThan(0)
  }
  const labels = slots(`${prefix}-column-label`)
  expect(labels).toHaveLength(2)
  for (const label of labels) expectClasses(label, styles.timePickerColumnLabelClassName)
  expect(slot(`${prefix}-list`)).toBeNull()
}

export const segmentValues = (input: Element) =>
  [...input.querySelectorAll<HTMLInputElement>('input')].map((segment) => segment.value)
