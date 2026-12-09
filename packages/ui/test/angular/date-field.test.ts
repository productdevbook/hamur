// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DateField,
  DateFieldClear,
  DateFieldInput,
  DateFieldSegment,
} from '../../angular/date-field/date-field.ts'
import {
  DateTimeField,
  DateTimeFieldClear,
  DateTimeFieldInput,
  DateTimeFieldSegment,
} from '../../angular/date-time-field/date-time-field.ts'
import {
  TimeField,
  TimeFieldClear,
  TimeFieldInput,
  TimeFieldSegment,
} from '../../angular/time-field/time-field.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as dateField from '../../styles/date-field.ts'
import * as dateTimeField from '../../styles/date-time-field.ts'
import * as timeField from '../../styles/time-field.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

@Component({
  imports: [DateField, DateFieldInput, DateFieldSegment, DateFieldClear],
  template: `
    <div
      uiDateField
      aria-label="Due date"
      class="mt-7"
      locale="en-US"
      today="2026-11-07"
      defaultValue="2026-11-07"
    >
      <div uiDateFieldInput></div>
      <button uiDateFieldClear></button>
    </div>
  `,
})
class Default {}

@Component({
  imports: [DateField, DateFieldInput, DateFieldSegment, DateFieldClear],
  template: `
    <div
      uiDateField
      aria-label="Due date"
      locale="en-US"
      today="2026-11-07"
      defaultValue="2026-11-07"
    >
      <div uiDateFieldInput>
        <input
          uiDateFieldSegment
          [segment]="{
            index: 0,
            type: 'month',
            text: '',
            placeholder: 'mm',
            value: null,
            min: 1,
            max: 12,
            editable: true,
          }"
          class="mt-7"
        />
      </div>
      <button uiDateFieldClear></button>
    </div>
  `,
})
class Custom {}

describe('DateField', () => {
  it('renders the root, the input, every segment and the clear with its classes', async () => {
    await render(Default)
    await flush()
    expect(classes(slot('date-field')!)).toEqual(
      classesOf(cn(dateField.dateFieldClassName, 'mt-7')),
    )
    expect(classes(slot('date-field-input')!)).toEqual(classesOf(dateField.dateFieldInputClassName))
    const segments = all('date-field-segment')
    expect(segments.map((segment) => segment.tagName)).toEqual([
      'INPUT',
      'SPAN',
      'INPUT',
      'SPAN',
      'INPUT',
    ])
    for (const segment of segments) {
      expect(classes(segment)).toEqual(classesOf(dateField.dateFieldSegmentClassName))
    }
    expect(segments.map((segment) => segment.getAttribute('data-type'))).toEqual([
      'month',
      'literal',
      'day',
      'literal',
      'year',
    ])
    expect(segments[0].getAttribute('role')).toBe('spinbutton')
    expect(segments[1].getAttribute('aria-hidden')).toBe('true')
    const clear = slot('date-field-clear')!
    expect(classes(clear)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
          dateField.dateFieldClearClassName,
        ),
      ),
    )
    expect(clear.getAttribute('aria-label')).toBe('Clear')
    expect(clear.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('clears the value from the clear', async () => {
    await render(Default)
    await flush()
    const root = slot('date-field')!
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(all('date-field-segment')[0].hasAttribute('data-placeholder')).toBe(false)
    slot('date-field-clear')!.click()
    await flush()
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(all('date-field-segment')[0].hasAttribute('data-placeholder')).toBe(true)
    expect(slot('date-field-clear')!.hasAttribute('data-empty')).toBe(true)
  })

  it("renders the input's own content in place of the segments, with the segment's classes", async () => {
    await render(Custom)
    await flush()
    const segments = all('date-field-segment')
    expect(segments).toHaveLength(1)
    expect(classes(segments[0])).toEqual(classesOf(cn(dateField.dateFieldSegmentClassName, 'mt-7')))
  })
})

@Component({
  imports: [TimeField, TimeFieldInput, TimeFieldSegment, TimeFieldClear],
  template: `
    <div
      uiTimeField
      aria-label="When"
      class="mt-7"
      locale="en-US"
      today="2026-11-07"
      [hourCycle]="12"
    >
      <div uiTimeFieldInput></div>
      <button uiTimeFieldClear></button>
    </div>
  `,
})
class TimeExample {}

@Component({
  imports: [DateTimeField, DateTimeFieldInput, DateTimeFieldSegment, DateTimeFieldClear],
  template: `
    <div
      uiDateTimeField
      aria-label="When"
      class="mt-7"
      locale="en-US"
      today="2026-11-07"
      [hourCycle]="12"
    >
      <div uiDateTimeFieldInput></div>
      <button uiDateTimeFieldClear></button>
    </div>
  `,
})
class DateTimeExample {}

describe.each([
  {
    name: 'TimeField',
    slug: 'time-field',
    Example: TimeExample,
    classNames: {
      root: timeField.timeFieldClassName,
      input: timeField.timeFieldInputClassName,
      segment: timeField.timeFieldSegmentClassName,
      clear: timeField.timeFieldClearClassName,
    },
    types: ['hour', 'literal', 'minute', 'literal', 'dayPeriod'],
  },
  {
    name: 'DateTimeField',
    slug: 'date-time-field',
    Example: DateTimeExample,
    classNames: {
      root: dateTimeField.dateTimeFieldClassName,
      input: dateTimeField.dateTimeFieldInputClassName,
      segment: dateTimeField.dateTimeFieldSegmentClassName,
      clear: dateTimeField.dateTimeFieldClearClassName,
    },
    types: [
      'month',
      'literal',
      'day',
      'literal',
      'year',
      'literal',
      'hour',
      'literal',
      'minute',
      'literal',
      'dayPeriod',
    ],
  },
])('$name', ({ slug, Example, classNames, types }) => {
  it('renders the root, the input, every segment and the clear with its classes', async () => {
    await render(Example)
    await flush()
    expect(classes(slot(slug)!)).toEqual(classesOf(cn(classNames.root, 'mt-7')))
    expect(classes(slot(`${slug}-input`)!)).toEqual(classesOf(classNames.input))
    const segments = all(`${slug}-segment`)
    expect(segments.map((segment) => segment.getAttribute('data-type'))).toEqual(types)
    for (const segment of segments) {
      expect(classes(segment)).toEqual(classesOf(classNames.segment))
    }
    expect(classes(slot(`${slug}-clear`)!)).toEqual(
      classesOf(cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), classNames.clear)),
    )
    expect(slot(`${slug}-clear`)!.hasAttribute('data-empty')).toBe(true)
  })
})
