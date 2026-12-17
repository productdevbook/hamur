// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  TimeRangePicker,
  TimeRangePickerClear,
  TimeRangePickerColumn,
  TimeRangePickerColumnLabel,
  TimeRangePickerColumns,
  TimeRangePickerControl,
  TimeRangePickerInput,
  TimeRangePickerList,
  TimeRangePickerPopup,
  TimeRangePickerPortal,
  TimeRangePickerPositioner,
  TimeRangePickerSeparator,
  TimeRangePickerTrigger,
} from '../../angular/time-range-picker/time-range-picker.ts'
import { expectColumns, expectList, segmentValues, slot, slots } from '../time-picker-fixture.ts'
import { expectRangeField } from '../time-range-picker-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const imports = [
  TimeRangePicker,
  TimeRangePickerClear,
  TimeRangePickerColumn,
  TimeRangePickerColumnLabel,
  TimeRangePickerColumns,
  TimeRangePickerControl,
  TimeRangePickerInput,
  TimeRangePickerList,
  TimeRangePickerPopup,
  TimeRangePickerPortal,
  TimeRangePickerPositioner,
  TimeRangePickerSeparator,
  TimeRangePickerTrigger,
]

@Component({
  imports,
  template: `
    <ng-container
      uiTimeRangePicker
      locale="en-US"
      min="09:00"
      max="11:00"
      (valueChange)="values.push($event.value)"
    >
      <div uiTimeRangePickerControl aria-label="Shift" [class]="'mt-7'">
        <div uiTimeRangePickerInput type="start"></div>
        <span uiTimeRangePickerSeparator></span>
        <div uiTimeRangePickerInput type="end"></div>
        <button uiTimeRangePickerClear></button>
        <button uiTimeRangePickerTrigger></button>
      </div>
      <ng-template uiTimeRangePickerPortal>
        <div uiTimeRangePickerPositioner>
          <div uiTimeRangePickerPopup>
            <div uiTimeRangePickerList [step]="3600"></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class ListExample {
  values: unknown[] = []
}

@Component({
  imports,
  template: `
    <ng-container
      uiTimeRangePicker
      locale="en-US"
      min="09:00"
      max="11:00"
      (valueChange)="values.push($event.value)"
    >
      <div uiTimeRangePickerControl aria-label="Shift" [class]="'mt-7'">
        <div uiTimeRangePickerInput type="start"></div>
        <span uiTimeRangePickerSeparator></span>
        <div uiTimeRangePickerInput type="end"></div>
        <button uiTimeRangePickerClear></button>
        <button uiTimeRangePickerTrigger></button>
      </div>
      <ng-template uiTimeRangePickerPortal>
        <div uiTimeRangePickerPositioner>
          <div uiTimeRangePickerPopup>
            <div uiTimeRangePickerColumns>
              @for (type of types; track type) {
                <div>
                  <div uiTimeRangePickerColumnLabel [type]="type"></div>
                  <div uiTimeRangePickerColumn [type]="type"></div>
                </div>
              }
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class ColumnsExample {
  readonly types = ['hour', 'minute'] as const
  values: unknown[] = []
}

const optionOf = (value: string) =>
  document.querySelector<HTMLElement>(
    `[data-slot="time-range-picker-option"][data-value="${value}"]`,
  )!

const open = () =>
  vi.waitFor(async () => {
    await flush()
    expect(slot('time-range-picker-popup')).not.toBeNull()
  })

describe('TimeRangePicker', () => {
  it('renders the field with its classes', async () => {
    await render(ListExample)
    expectRangeField()
  })

  it('opens a list of times, each with its classes, and picks one', async () => {
    const { component } = await render(ListExample)
    slot('time-range-picker-trigger')!.click()
    await open()
    expectList('time-range-picker')
    optionOf('09:00').click()
    await flush()
    expect(component.values).toEqual([])
    optionOf('10:00').click()
    await vi.waitFor(async () => {
      await flush()
      expect(slot('time-range-picker-popup')).toBeNull()
    })
    expect(component.values).toEqual([{ start: '09:00', end: '10:00' }])
    const [start, end] = slots('time-range-picker-input')
    expect(segmentValues(start).slice(0, 2)).toEqual(['9', '00'])
    expect(segmentValues(end).slice(0, 2)).toEqual(['10', '00'])
  })

  it('opens columns with their labels, each with its classes', async () => {
    await render(ColumnsExample)
    slot('time-range-picker-trigger')!.click()
    await open()
    expectColumns('time-range-picker')
  })
})
