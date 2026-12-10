import * as React from 'react'
import { expect } from 'vitest'
import * as WeekCalendarModule from '@base-ui/react/week-calendar'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { act, screen } from '@mui/internal-test-utils'

export const WeekCalendar = (WeekCalendarModule as Record<string, any>).WeekCalendar
export const ported = WeekCalendar != null

export const TODAY = '2026-11-11'
export const LABEL = 'Reporting week'

const utc = (date: string) => new Date(`${date}T00:00:00Z`)

export function monthLabel(month: string, locale = 'en-US') {
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    calendar: 'gregory',
    timeZone: 'UTC',
  }).format(utc(`${month}-01`))
}

export function fullDate(date: string, locale = 'en-US') {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    calendar: 'gregory',
    timeZone: 'UTC',
  }).format(utc(date))
}

export function weekdayNames(style: 'short' | 'long', locale = 'en-US') {
  const formatter = new Intl.DateTimeFormat(locale, { weekday: style, timeZone: 'UTC' })
  return Array.from({ length: 7 }, (_, index) => formatter.format(utc(`2023-01-0${index + 1}`)))
}

export function localeDigits(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { useGrouping: false }).format(value)
}

export function weekRange(
  start: string,
  end: string,
  options: { locale?: string; month: 'long' | 'short'; to?: string },
) {
  const { locale = 'en-US', month, to } = options
  const formatter = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month,
    day: 'numeric',
    calendar: 'gregory',
    timeZone: 'UTC',
  })
  if (to == null) {
    return formatter.formatRange(utc(start), utc(end))
  }
  const parts = formatter.formatRangeToParts(utc(start), utc(end))
  const separator = parts.findIndex((part) => part.source === 'endRange') - 1
  return parts.map((part, index) => (index === separator ? ` ${to} ` : part.value)).join('')
}

export interface NameOptions {
  locale?: string
  week?: string
  to?: string
  words?: string[]
}

export function weekName(start: string, end: string, number: number, options: NameOptions = {}) {
  const { locale = 'en-US', week = 'Week {week}', to = 'to', words = [] } = options
  return [
    week.replace('{week}', localeDigits(number, locale)),
    weekRange(start, end, { locale, month: 'long', to }),
    ...words,
  ].join(', ')
}

export function WeekGrid(props: { rowValue?: (start: string) => string }) {
  const { rowValue } = props
  return (
    <WeekCalendar.Grid data-testid="grid">
      {(grid: any) => (
        <>
          <WeekCalendar.GridHeader>
            <WeekCalendar.GridRow>
              <WeekCalendar.WeekNumberHeaderCell data-testid="week-number-header">
                Wk
              </WeekCalendar.WeekNumberHeaderCell>
              {grid.weekdays.map((weekday: any) => (
                <WeekCalendar.HeaderCell key={weekday.index} weekday={weekday.index} />
              ))}
            </WeekCalendar.GridRow>
          </WeekCalendar.GridHeader>
          <WeekCalendar.GridBody>
            {grid.weeks.map((entry: any) => (
              <WeekCalendar.Row
                key={entry.week.start}
                value={rowValue ? rowValue(entry.week.start) : entry.week.start}
              >
                <WeekCalendar.WeekNumber />
                {entry.days.map((day: any) => (
                  <WeekCalendar.Cell key={day.date} date={day.date}>
                    <WeekCalendar.Day />
                  </WeekCalendar.Cell>
                ))}
              </WeekCalendar.Row>
            ))}
          </WeekCalendar.GridBody>
        </>
      )}
    </WeekCalendar.Grid>
  )
}

export interface WeekProps {
  field?: boolean
  nav?: boolean
  heading?: boolean
  after?: boolean
  fieldProps?: Record<string, any>
  rowValue?: (start: string) => string
  [prop: string]: any
}

export function Week(props: WeekProps) {
  const {
    field = true,
    nav = true,
    heading = true,
    after = false,
    fieldProps = {},
    rowValue,
    ...rootProps
  } = props
  const calendar = (
    <WeekCalendar.Root data-testid="root" locale="en-US" today={TODAY} {...rootProps}>
      {nav ? <WeekCalendar.PrevButton /> : null}
      {heading ? <WeekCalendar.Heading data-testid="heading" /> : null}
      {nav ? <WeekCalendar.NextButton /> : null}
      <WeekGrid rowValue={rowValue} />
    </WeekCalendar.Root>
  )
  return (
    <div>
      {field ? (
        <Field.Root data-testid="field" {...fieldProps}>
          <Field.Label data-testid="label">{LABEL}</Field.Label>
          {calendar}
        </Field.Root>
      ) : (
        calendar
      )}
      {after ? (
        <button type="button" data-testid="after">
          after
        </button>
      ) : null}
    </div>
  )
}

export function IsoWeek(props: WeekProps) {
  return <Week weekRule="iso" {...props} />
}

export function GermanWeek(props: WeekProps) {
  return <Week locale="de-DE" {...props} />
}

export function PortugalWeek(props: WeekProps) {
  return <Week locale="pt-PT" {...props} />
}

export function SaturdayWeek(props: WeekProps) {
  return (
    <DirectionProvider direction="rtl">
      <Week locale="ar-EG" {...props} />
    </DirectionProvider>
  )
}

export function ControlledWeek(
  props: WeekProps & { initialValue?: string | null; initialMonth?: string },
) {
  const {
    initialValue = null,
    initialMonth = '2026-11',
    onValueChange,
    onVisibleMonthChange,
    ...rest
  } = props
  const [value, setValue] = React.useState<string | null>(initialValue)
  const [month, setMonth] = React.useState(initialMonth)
  return (
    <Week
      {...rest}
      value={value}
      visibleMonth={month}
      onValueChange={(next: string | null, details: any) => {
        onValueChange?.(next, details)
        if (!details.isCanceled) {
          setValue(next)
        }
      }}
      onVisibleMonthChange={(next: string, details: any) => {
        onVisibleMonthChange?.(next, details)
        if (!details.isCanceled) {
          setMonth(next)
        }
      }}
    />
  )
}

export function FormWeek(props: Record<string, any>) {
  return (
    <Form data-testid="form" onSubmit={(event) => event.preventDefault()}>
      <Field.Root name="week" data-testid="field">
        <Field.Label>{LABEL}</Field.Label>
        <WeekCalendar.Root locale="en-US" today={TODAY} {...props}>
          <WeekCalendar.Heading />
          <WeekGrid />
        </WeekCalendar.Root>
        <Field.Error match="valueMissing" data-testid="error">
          Choose a week
        </Field.Error>
      </Field.Root>
      <button type="submit" data-testid="submit">
        Submit
      </button>
      <button type="reset" data-testid="reset">
        Reset
      </button>
    </Form>
  )
}

export function row(start: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(`tbody tr[data-value="${start}"]`)
  if (!found) {
    throw new Error(`No row for ${start}`)
  }
  return found
}

export const rows = () => Array.from(document.querySelectorAll<HTMLElement>('tbody tr'))
export const rowStarts = () => rows().map((element) => element.getAttribute('data-value'))
export const rowWeeks = () => rows().map((element) => element.getAttribute('data-week'))
export const tabStops = () => rows().filter((element) => element.getAttribute('tabindex') === '0')

export function cell(date: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(`[role="gridcell"][data-value="${date}"]`)
  if (!found) {
    throw new Error(`No cell for ${date}`)
  }
  return found
}

export const cells = () => Array.from(document.querySelectorAll<HTMLElement>('[role="gridcell"]'))
export const weekNumber = (start: string) =>
  row(start).querySelector<HTMLElement>('th, [role="rowheader"]')!
export const heading = () => screen.getByTestId('heading').textContent
export const grid = () => screen.getByRole('grid')
export const status = () => document.querySelector<HTMLElement>('[role="status"]')!
export const hiddenInput = () => document.querySelector<HTMLInputElement>('input[type="date"]')!
export const prevButton = () => screen.getByRole('button', { name: 'Previous month' })
export const nextButton = () => screen.getByRole('button', { name: 'Next month' })
export const submitted = (target: HTMLFormElement) => Array.from(new FormData(target).entries())

export async function focusRow(start: string) {
  await act(() => row(start).focus())
  expect(row(start)).toHaveFocus()
}

export async function wait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}
