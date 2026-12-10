import { expect, vi } from 'vitest'
import { buttonVariants } from '../styles/button.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import { cn } from '../styles/utils.ts'
import { weekCalendarClassName } from '../styles/week-calendar.ts'
import * as styles from '../styles/week-picker.ts'
import { expectWeekCalendarContent, rowOf } from './week-calendar-fixture.ts'

export { defaultValue, label, locale, today } from './week-calendar-fixture.ts'

export type WeekPickerClassNames = Record<'trigger', string>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

/**
 * The closed picker with `2026-11-11` chosen: the Trigger as an outline button with lucide's
 * CalendarDays before the Value, which shows week 46.
 */
export async function expectWeekPickerTrigger(classNames: WeekPickerClassNames) {
  const trigger = slot('week-picker-trigger')!
  expect(trigger.tagName).toBe('BUTTON')
  expect(classesOf(trigger)).toEqual(sorted(classNames.trigger))
  expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  const icon = trigger.querySelector('svg')!
  expect(icon.getAttribute('aria-hidden')).toBe('true')
  expect(icon.querySelectorAll('path')).toHaveLength(9)
  expect(icon.querySelectorAll('rect')).toHaveLength(1)
  const value = slot('week-picker-value')!
  expect(value.parentElement).toBe(trigger)
  expect(icon.nextElementSibling).toBe(value)
  expect(classesOf(value)).toEqual(sorted(styles.weekPickerValueClassName))
  await vi.waitFor(() => expect(value.textContent).toMatch(/^Week 46, Nov 8/))
  expect(value.hasAttribute('data-placeholder')).toBe(false)
  expect(slot('week-picker-popup')).toBeNull()
}

/** With no value the Value shows the placeholder, marked for the muted colour. */
export function expectPlaceholder() {
  const value = slot('week-picker-value')!
  expect(value.textContent).toBe('Choose week')
  expect(value.hasAttribute('data-placeholder')).toBe(true)
}

/**
 * The Trigger opens the popup, built from `popover` and `week-calendar`; a press on the row of
 * November 15 chooses week 47, closes the popup and shows it in the Value.
 */
export async function expectOpensAndChooses(act: (action: () => void) => unknown = (a) => a()) {
  await act(() => slot('week-picker-trigger')!.click())
  await vi.waitFor(() => expect(slot('week-picker-popup')).not.toBeNull())
  expect(classesOf(slot('week-picker-positioner')!)).toEqual(
    sorted(popoverContentPositionerClassName),
  )
  const popup = slot('week-picker-popup')!
  expect(popup.getAttribute('role')).toBe('dialog')
  expect(classesOf(popup)).toEqual(
    sorted(cn(popoverContentClassName, styles.weekPickerPopupClassName)),
  )
  const calendar = slot('week-picker-calendar')!
  expect(classesOf(calendar)).toEqual(sorted(weekCalendarClassName))
  await expectWeekCalendarContent()
  const close = slot('week-picker-close')!
  expect(classesOf(close)).toEqual(
    sorted(cn(buttonVariants({ variant: 'outline', size: 'sm' }), styles.weekPickerCloseClassName)),
  )
  await act(() => rowOf('2026-11-15').click())
  await vi.waitFor(() => expect(slot('week-picker-popup')).toBeNull())
  await vi.waitFor(() => expect(slot('week-picker-value')!.textContent).toMatch(/^Week 47, Nov 15/))
}

/** Close closes the popup. */
export async function expectCloseCloses(act: (action: () => void) => unknown = (a) => a()) {
  await act(() => slot('week-picker-trigger')!.click())
  await vi.waitFor(() => expect(slot('week-picker-close')).not.toBeNull())
  await act(() => slot('week-picker-close')!.click())
  await vi.waitFor(() => expect(slot('week-picker-popup')).toBeNull())
}
