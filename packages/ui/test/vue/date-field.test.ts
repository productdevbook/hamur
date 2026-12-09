import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as dateField from '../../styles/date-field.ts'
import * as dateTimeField from '../../styles/date-time-field.ts'
import * as timeField from '../../styles/time-field.ts'
import { cn } from '../../styles/utils.ts'
import { DateField, DateFieldClear, DateFieldInput, DateFieldSegment } from '../../vue/date-field'
import { DateTimeField, DateTimeFieldClear, DateTimeFieldInput } from '../../vue/date-time-field'
import { TimeField, TimeFieldClear, TimeFieldInput } from '../../vue/time-field'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
const settle = async () => {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await nextTick()
}

describe('DateField', () => {
  it('renders the root, the input, every segment and the clear with its classes', async () => {
    await render(() =>
      h(
        DateField,
        {
          'aria-label': 'Due date',
          class: 'mt-7',
          locale: 'en-US',
          today: '2026-11-07',
          defaultValue: '2026-11-07',
        },
        () => [h(DateFieldInput), h(DateFieldClear)],
      ),
    )
    await settle()
    expect(slot('date-field')!.getAttribute('class')).toBe(cn(dateField.dateFieldClassName, 'mt-7'))
    expect(slot('date-field-input')!.getAttribute('class')).toBe(dateField.dateFieldInputClassName)
    const segments = all('date-field-segment')
    expect(segments.map((segment) => segment.tagName)).toEqual([
      'INPUT',
      'SPAN',
      'INPUT',
      'SPAN',
      'INPUT',
    ])
    for (const segment of segments) {
      expect(segment.getAttribute('class')).toBe(dateField.dateFieldSegmentClassName)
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
    expect(clear.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), dateField.dateFieldClearClassName),
    )
    expect(clear.getAttribute('aria-label')).toBe('Clear')
    expect(clear.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it("draws a segment from the input's slot and clears the value from the clear", async () => {
    await render(() =>
      h(
        DateField,
        {
          'aria-label': 'Due date',
          locale: 'en-US',
          today: '2026-11-07',
          defaultValue: '2026-11-07',
        },
        () => [
          h(DateFieldInput, null, {
            default: ({ segments }: { segments: { index: number }[] }) =>
              segments.map((segment) =>
                h(DateFieldSegment, { key: segment.index, segment, class: 'mt-7' } as never),
              ),
          }),
          h(DateFieldClear),
        ],
      ),
    )
    await settle()
    expect(all('date-field-segment')[0].getAttribute('class')).toBe(
      cn(dateField.dateFieldSegmentClassName, 'mt-7'),
    )
    const root = slot('date-field')!
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(all('date-field-segment')[0].hasAttribute('data-placeholder')).toBe(false)
    slot('date-field-clear')!.click()
    await settle()
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(all('date-field-segment')[0].hasAttribute('data-placeholder')).toBe(true)
    expect(slot('date-field-clear')!.hasAttribute('data-empty')).toBe(true)
  })
})

describe.each([
  {
    name: 'TimeField',
    slug: 'time-field',
    Root: TimeField,
    Input: TimeFieldInput,
    Clear: TimeFieldClear,
    classes: {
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
    Root: DateTimeField,
    Input: DateTimeFieldInput,
    Clear: DateTimeFieldClear,
    classes: {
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
])('$name', ({ slug, Root, Input, Clear, classes, types }) => {
  it('renders the root, the input, every segment and the clear with its classes', async () => {
    await render(() =>
      h(
        Root,
        {
          'aria-label': 'When',
          class: 'mt-7',
          locale: 'en-US',
          today: '2026-11-07',
          hourCycle: 12,
        },
        () => [h(Input), h(Clear)],
      ),
    )
    await settle()
    expect(slot(slug)!.getAttribute('class')).toBe(cn(classes.root, 'mt-7'))
    expect(slot(`${slug}-input`)!.getAttribute('class')).toBe(classes.input)
    const segments = all(`${slug}-segment`)
    expect(segments.map((segment) => segment.getAttribute('data-type'))).toEqual(types)
    for (const segment of segments) {
      expect(segment.getAttribute('class')).toBe(classes.segment)
    }
    expect(slot(`${slug}-clear`)!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), classes.clear),
    )
    expect(slot(`${slug}-clear`)!.hasAttribute('data-empty')).toBe(true)
  })
})
