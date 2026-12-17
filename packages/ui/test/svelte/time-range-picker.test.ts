import { afterEach, describe, expect, it, vi } from 'vitest'
import { expectColumns, expectList, segmentValues, slot, slots } from '../time-picker-fixture.ts'
import { expectRangeField } from '../time-range-picker-fixture.ts'
import TimeRangePickerFixture from './fixtures/TimeRangePickerFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const optionOf = (value: string) =>
  document.querySelector<HTMLElement>(
    `[data-slot="time-range-picker-option"][data-value="${value}"]`,
  )!

describe('TimeRangePicker', () => {
  it('renders the field with its classes', async () => {
    await mount(TimeRangePickerFixture)
    expectRangeField()
  })

  it('opens a list of times, each with its classes, and picks one', async () => {
    const onValueChange = vi.fn()
    await mount(TimeRangePickerFixture, { onValueChange })
    await interact(() => slot('time-range-picker-trigger')!.click())
    expectList('time-range-picker')
    await interact(() => optionOf('09:00').click())
    expect(onValueChange).not.toHaveBeenCalled()
    await interact(() => optionOf('10:00').click())
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '09:00', end: '10:00' })
    expect(slot('time-range-picker-popup')).toBeNull()
    const [start, end] = slots('time-range-picker-input')
    expect(segmentValues(start).slice(0, 2)).toEqual(['9', '00'])
    expect(segmentValues(end).slice(0, 2)).toEqual(['10', '00'])
  })

  it('opens columns with their labels, each with its classes', async () => {
    await mount(TimeRangePickerFixture, { columns: true })
    await interact(() => slot('time-range-picker-trigger')!.click())
    expectColumns('time-range-picker')
  })
})
