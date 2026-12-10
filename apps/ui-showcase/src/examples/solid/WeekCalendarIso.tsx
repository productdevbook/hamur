import { createMemo, createSignal, For } from 'solid-js'
import type { DateString } from '@hamur/ui-core'
import { WeekCalendar } from '@hamur/ui-solid/week-calendar'

const rules = [
  { rule: 'locale', label: 'en-US', text: 'Weeks start on Sunday; week 1 holds January 1.' },
  {
    rule: 'iso',
    label: 'ISO 8601',
    text: 'Weeks start on Monday; week 1 holds the first Thursday.',
  },
] as const

export default function WeekCalendarIsoExample() {
  const [rule, setRule] = createSignal<'locale' | 'iso'>('iso')
  const [value, setValue] = createSignal<DateString | null>('2027-01-01')
  const chosen = createMemo(() => {
    const date = value()
    return date
      ? WeekCalendar.getWeekOfDate(date, WeekCalendar.getWeekRule('en-US', { weekRule: rule() }))
      : null
  })
  return (
    <div class="stack">
      <div class="calendar-locales" role="group" aria-label="Week rule">
        <For each={rules}>
          {(entry) => (
            <button
              type="button"
              class="calendar-chip"
              aria-pressed={entry.rule === rule() ? 'true' : 'false'}
              onClick={() => setRule(entry.rule)}
            >
              {entry.label}
            </button>
          )}
        </For>
      </div>
      <p class="muted">{rules.find((entry) => entry.rule === rule())!.text}</p>
      <WeekCalendar.Root
        class="calendar"
        aria-label="Billing week"
        locale="en-US"
        weekRule={rule()}
        today="2026-11-11"
        defaultVisibleMonth="2027-01"
        value={value()}
        onValueChange={(next) => setValue(next)}
      >
        <div class="calendar-header">
          <WeekCalendar.PrevButton class="calendar-nav">‹</WeekCalendar.PrevButton>
          <WeekCalendar.Heading class="calendar-heading" />
          <WeekCalendar.NextButton class="calendar-nav">›</WeekCalendar.NextButton>
        </div>
        <WeekCalendar.Grid class="calendar-grid week-calendar-grid">
          {(grid) => (
            <>
              <WeekCalendar.GridHeader>
                <WeekCalendar.GridRow>
                  <WeekCalendar.WeekNumberHeaderCell class="calendar-weekday">
                    Wk
                  </WeekCalendar.WeekNumberHeaderCell>
                  <For each={grid.weekdays}>
                    {(weekday) => (
                      <WeekCalendar.HeaderCell weekday={weekday.index} class="calendar-weekday" />
                    )}
                  </For>
                </WeekCalendar.GridRow>
              </WeekCalendar.GridHeader>
              <WeekCalendar.GridBody>
                <For each={grid.weeks}>
                  {(entry) => (
                    <WeekCalendar.Row value={entry.week.start} class="week-calendar-row">
                      <WeekCalendar.WeekNumber class="week-calendar-number" />
                      <For each={entry.days}>
                        {(day) => (
                          <WeekCalendar.Cell date={day.date} class="week-calendar-cell">
                            <WeekCalendar.Day class="calendar-day" />
                          </WeekCalendar.Cell>
                        )}
                      </For>
                    </WeekCalendar.Row>
                  )}
                </For>
              </WeekCalendar.GridBody>
            </>
          )}
        </WeekCalendar.Grid>
      </WeekCalendar.Root>
      <p class="muted">
        Week:{' '}
        {chosen()
          ? `${WeekCalendar.formatWeekString(chosen()!)}, ${chosen()!.start} to ${chosen()!.end}`
          : 'none'}
      </p>
    </div>
  )
}
