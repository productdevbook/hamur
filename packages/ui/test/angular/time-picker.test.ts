// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  TimePicker,
  TimePickerClear,
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerControl,
  TimePickerInput,
  TimePickerList,
  TimePickerPopup,
  TimePickerPortal,
  TimePickerPositioner,
  TimePickerTrigger,
} from '../../angular/time-picker/time-picker.ts'
import * as picker from '../../styles/date-picker.ts'
import {
  expectColumns,
  expectField,
  expectList,
  segmentValues,
  slot,
} from '../time-picker-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const imports = [
  TimePicker,
  TimePickerClear,
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerControl,
  TimePickerInput,
  TimePickerList,
  TimePickerPopup,
  TimePickerPortal,
  TimePickerPositioner,
  TimePickerTrigger,
]

@Component({
  imports,
  template: `
    <ng-container
      uiTimePicker
      locale="en-US"
      min="09:00"
      max="11:00"
      (valueChange)="values.push($event.value)"
    >
      <div uiTimePickerControl aria-label="Start" [class]="'mt-7'">
        <div uiTimePickerInput></div>
        <button uiTimePickerClear></button>
        <button uiTimePickerTrigger></button>
      </div>
      <ng-template uiTimePickerPortal>
        <div uiTimePickerPositioner>
          <div uiTimePickerPopup>
            <div uiTimePickerList [step]="3600"></div>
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
      uiTimePicker
      locale="en-US"
      min="09:00"
      max="11:00"
      (valueChange)="values.push($event.value)"
    >
      <div uiTimePickerControl aria-label="Start" [class]="'mt-7'">
        <div uiTimePickerInput></div>
        <button uiTimePickerClear></button>
        <button uiTimePickerTrigger></button>
      </div>
      <ng-template uiTimePickerPortal>
        <div uiTimePickerPositioner>
          <div uiTimePickerPopup>
            <div uiTimePickerColumns>
              @for (type of types; track type) {
                <div>
                  <div uiTimePickerColumnLabel [type]="type"></div>
                  <div uiTimePickerColumn [type]="type"></div>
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
  document.querySelector<HTMLElement>(`[data-slot="time-picker-option"][data-value="${value}"]`)!

const open = () =>
  vi.waitFor(async () => {
    await flush()
    expect(slot('time-picker-popup')).not.toBeNull()
  })

describe('TimePicker', () => {
  it('renders the field with its classes', async () => {
    await render(ListExample)
    expectField('time-picker', picker.datePickerControlClassName, picker.datePickerInputClassName)
  })

  it('opens a list of times, each with its classes, and picks one', async () => {
    const { component } = await render(ListExample)
    slot('time-picker-trigger')!.click()
    await open()
    expectList('time-picker')
    optionOf('10:00').click()
    await vi.waitFor(async () => {
      await flush()
      expect(slot('time-picker-popup')).toBeNull()
    })
    expect(component.values).toEqual(['10:00'])
    expect(segmentValues(slot('time-picker-input')!).slice(0, 2)).toEqual(['10', '00'])
  })

  it('opens columns with their labels, each with its classes', async () => {
    await render(ColumnsExample)
    slot('time-picker-trigger')!.click()
    await open()
    expectColumns('time-picker')
  })
})
