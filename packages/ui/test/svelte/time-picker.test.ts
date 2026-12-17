import { afterEach, describe, expect, it, vi } from 'vitest'
import * as picker from '../../styles/date-picker.ts'
import {
  expectColumns,
  expectField,
  expectList,
  segmentValues,
  slot,
} from '../time-picker-fixture.ts'
import TimePickerFixture from './fixtures/TimePickerFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const optionOf = (value: string) =>
  document.querySelector<HTMLElement>(`[data-slot="time-picker-option"][data-value="${value}"]`)!

describe('TimePicker', () => {
  it('renders the field with its classes', async () => {
    await mount(TimePickerFixture)
    expectField('time-picker', picker.datePickerControlClassName, picker.datePickerInputClassName)
  })

  it('opens a list of times, each with its classes, and picks one', async () => {
    const onValueChange = vi.fn()
    await mount(TimePickerFixture, { onValueChange })
    await interact(() => slot('time-picker-trigger')!.click())
    expectList('time-picker')
    await interact(() => optionOf('10:00').click())
    expect(onValueChange.mock.calls[0][0]).toBe('10:00')
    expect(slot('time-picker-popup')).toBeNull()
    expect(segmentValues(slot('time-picker-input')!).slice(0, 2)).toEqual(['10', '00'])
  })

  it('opens columns with their labels, each with its classes', async () => {
    await mount(TimePickerFixture, { columns: true })
    await interact(() => slot('time-picker-trigger')!.click())
    expectColumns('time-picker')
  })
})
