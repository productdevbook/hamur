import * as React from 'react'
import { Calendar } from '@hamur/ui-react/calendar'

const locales = [
  { locale: 'en-US', dir: 'ltr', weekStart: 'Sunday' },
  { locale: 'de-DE', dir: 'ltr', weekStart: 'Monday' },
  { locale: 'ar-EG', dir: 'rtl', weekStart: 'Saturday' },
] as const

export default function CalendarLocaleExample() {
  const [locale, setLocale] = React.useState<string>('ar-EG')
  const [monday, setMonday] = React.useState(false)
  const current = locales.find((entry) => entry.locale === locale)!
  return (
    <div className="stack">
      <div className="calendar-locales" role="group" aria-label="Locale">
        {locales.map((entry) => (
          <button
            key={entry.locale}
            type="button"
            className="calendar-chip"
            aria-pressed={entry.locale === locale}
            onClick={() => setLocale(entry.locale)}
          >
            {entry.locale}
          </button>
        ))}
      </div>
      <label className="row">
        <input
          type="checkbox"
          checked={monday}
          onChange={(event) => setMonday(event.target.checked)}
        />
        firstDayOfWeek=1 (Monday)
      </label>
      <Calendar.Root
        className="calendar"
        aria-label="Date"
        dir={current.dir}
        locale={locale}
        firstDayOfWeek={monday ? 1 : undefined}
        today="2026-11-07"
        defaultValue="2026-11-12"
      >
        <div className="calendar-header">
          <Calendar.PrevButton className="calendar-nav">‹</Calendar.PrevButton>
          <Calendar.Heading className="calendar-heading" />
          <Calendar.NextButton className="calendar-nav">›</Calendar.NextButton>
        </div>
        <Calendar.Grid className="calendar-grid">
          {(grid) => (
            <>
              <Calendar.GridHeader>
                <Calendar.GridRow>
                  {grid.weekdays.map((weekday) => (
                    <Calendar.HeaderCell
                      key={weekday.index}
                      weekday={weekday.index}
                      className="calendar-weekday"
                    />
                  ))}
                </Calendar.GridRow>
              </Calendar.GridHeader>
              <Calendar.GridBody>
                {grid.weeks.map((week, index) => (
                  <Calendar.GridRow key={index}>
                    {week.map((day) => (
                      <Calendar.Cell key={day.date} date={day.date} className="calendar-cell">
                        <Calendar.Day className="calendar-day" />
                      </Calendar.Cell>
                    ))}
                  </Calendar.GridRow>
                ))}
              </Calendar.GridBody>
            </>
          )}
        </Calendar.Grid>
      </Calendar.Root>
      <p className="muted">
        {locale}, {current.dir === 'rtl' ? 'right to left' : 'left to right'}, weeks start on{' '}
        {monday ? 'Monday' : current.weekStart}
      </p>
    </div>
  )
}
