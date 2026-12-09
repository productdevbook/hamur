import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as dateField from '../../styles/date-field.ts'
import * as dateTimeField from '../../styles/date-time-field.ts'
import * as timeField from '../../styles/time-field.ts'
import { cn } from '../../styles/utils.ts'
import DateFieldFixture from './fixtures/DateFieldFixture.svelte'
import DateTimeFieldFixture from './fixtures/DateTimeFieldFixture.svelte'
import TimeFieldFixture from './fixtures/TimeFieldFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('DateField', () => {
  it('renders the root, the input, every segment and the clear with its classes', async () => {
    await mount(DateFieldFixture, { class: 'mt-7' })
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

  it("draws a segment from the input's children and clears the value from the clear", async () => {
    await mount(DateFieldFixture, { custom: true })
    expect(all('date-field-segment')[0].getAttribute('class')).toBe(
      cn(dateField.dateFieldSegmentClassName, 'mt-7'),
    )
    const root = slot('date-field')!
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(all('date-field-segment')[0].hasAttribute('data-placeholder')).toBe(false)
    await interact(() => slot('date-field-clear')!.click())
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(all('date-field-segment')[0].hasAttribute('data-placeholder')).toBe(true)
    expect(slot('date-field-clear')!.hasAttribute('data-empty')).toBe(true)
  })
})

describe.each([
  {
    name: 'TimeField',
    slug: 'time-field',
    Fixture: TimeFieldFixture,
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
    Fixture: DateTimeFieldFixture,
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
])('$name', ({ slug, Fixture, classNames, types }) => {
  it('renders the root, the input, every segment and the clear with its classes', async () => {
    await mount(Fixture, { class: 'mt-7' })
    expect(slot(slug)!.getAttribute('class')).toBe(cn(classNames.root, 'mt-7'))
    expect(slot(`${slug}-input`)!.getAttribute('class')).toBe(classNames.input)
    const segments = all(`${slug}-segment`)
    expect(segments.map((segment) => segment.getAttribute('data-type'))).toEqual(types)
    for (const segment of segments) {
      expect(segment.getAttribute('class')).toBe(classNames.segment)
    }
    expect(slot(`${slug}-clear`)!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), classNames.clear),
    )
    expect(slot(`${slug}-clear`)!.hasAttribute('data-empty')).toBe(true)
  })
})
