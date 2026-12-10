import * as React from 'react'
import type { DateString } from '@hamur/ui-core'
import { WeekCalendar } from '@hamur/ui-react/week-calendar'

const rules = [
  { rule: 'locale', label: 'en-US', text: 'Weeks start on Sunday; week 1 holds January 1.' },
  {
    rule: 'iso',
    label: 'ISO 8601',
    text: 'Weeks start on Monday; week 1 holds the first Thursday.',
  },
] as const

export default function WeekCalendarIsoExample() {
  const [rule, setRule] = React.useState<'locale' | 'iso'>('iso')
  const [value, setValue] = React.useState<DateString | null>('2027-01-01')
  const chosen = value
    ? WeekCalendar.getWeekOfDate(value, WeekCalendar.getWeekRule('en-US', { weekRule: rule }))
    : null
  return (
    <div className="stack">
      <div className="calendar-locales" role="group" aria-label="Week rule">
        {rules.map((entry) => (
          <button
            key={entry.rule}
            type="button"
            className="calendar-chip"
            aria-pressed={entry.rule === rule}
            onClick={() => setRule(entry.rule)}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <p className="muted">{rules.find((entry) => entry.rule === rule)!.text}</p>
      <WeekCalendar.Root
        className="calendar"
        aria-label="Billing week"
        locale="en-US"
        weekRule={rule}
        today="2026-11-11"
        defaultVisibleMonth="2027-01"
        value={value}
        onValueChange={(next) => setValue(next)}
      >
        <div className="calendar-header">
          <WeekCalendar.PrevButton className="calendar-nav">‹</WeekCalendar.PrevButton>
          <WeekCalendar.Heading className="calendar-heading" />
          <WeekCalendar.NextButton className="calendar-nav">›</WeekCalendar.NextButton>
        </div>
        <WeekCalendar.Grid className="calendar-grid week-calendar-grid">
          {(grid) => (
            <>
              <WeekCalendar.GridHeader>
                <WeekCalendar.GridRow>
                  <WeekCalendar.WeekNumberHeaderCell className="calendar-weekday">
                    Wk
                  </WeekCalendar.WeekNumberHeaderCell>
                  {grid.weekdays.map((weekday) => (
                    <WeekCalendar.HeaderCell
                      key={weekday.index}
                      weekday={weekday.index}
                      className="calendar-weekday"
                    />
                  ))}
                </WeekCalendar.GridRow>
              </WeekCalendar.GridHeader>
              <WeekCalendar.GridBody>
                {grid.weeks.map(({ week, days }) => (
                  <WeekCalendar.Row
                    key={week.start}
                    value={week.start}
                    className="week-calendar-row"
                  >
                    <WeekCalendar.WeekNumber className="week-calendar-number" />
                    {days.map((day) => (
                      <WeekCalendar.Cell
                        key={day.date}
                        date={day.date}
                        className="week-calendar-cell"
                      >
                        <WeekCalendar.Day className="calendar-day" />
                      </WeekCalendar.Cell>
                    ))}
                  </WeekCalendar.Row>
                ))}
              </WeekCalendar.GridBody>
            </>
          )}
        </WeekCalendar.Grid>
      </WeekCalendar.Root>
      <p className="muted">
        Week:{' '}
        {chosen
          ? `${WeekCalendar.formatWeekString(chosen)}, ${chosen.start} to ${chosen.end}`
          : 'none'}
      </p>
    </div>
  )
}
