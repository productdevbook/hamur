import { createSignal, For } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'

const locales = [
  { locale: 'en-US', dir: 'ltr', weekStart: 'Sunday' },
  { locale: 'de-DE', dir: 'ltr', weekStart: 'Monday' },
  { locale: 'ar-EG', dir: 'rtl', weekStart: 'Saturday' },
] as const

export default function CalendarLocaleExample() {
  const [locale, setLocale] = createSignal<string>('ar-EG')
  const [monday, setMonday] = createSignal(false)
  const current = () => locales.find((entry) => entry.locale === locale())!
  return (
    <div class="stack">
      <div class="calendar-locales" role="group" aria-label="Locale">
        <For each={locales}>
          {(entry) => (
            <button
              type="button"
              class="calendar-chip"
              aria-pressed={entry.locale === locale() ? 'true' : 'false'}
              onClick={() => setLocale(entry.locale)}
            >
              {entry.locale}
            </button>
          )}
        </For>
      </div>
      <label class="row">
        <input
          type="checkbox"
          checked={monday()}
          onChange={(event) => setMonday(event.currentTarget.checked)}
        />
        firstDayOfWeek=1 (Monday)
      </label>
      <Calendar.Root
        class="calendar"
        aria-label="Date"
        dir={current().dir}
        locale={locale()}
        firstDayOfWeek={monday() ? 1 : undefined}
        today="2026-11-07"
        defaultValue="2026-11-12"
      >
        <div class="calendar-header">
          <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
          <Calendar.Heading class="calendar-heading" />
          <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
        </div>
        <Calendar.Grid class="calendar-grid">
          {(grid) => (
            <>
              <Calendar.GridHeader>
                <Calendar.GridRow>
                  <For each={grid.weekdays}>
                    {(weekday) => (
                      <Calendar.HeaderCell weekday={weekday.index} class="calendar-weekday" />
                    )}
                  </For>
                </Calendar.GridRow>
              </Calendar.GridHeader>
              <Calendar.GridBody>
                <For each={grid.weeks}>
                  {(week) => (
                    <Calendar.GridRow>
                      <For each={week}>
                        {(day) => (
                          <Calendar.Cell date={day.date} class="calendar-cell">
                            <Calendar.Day class="calendar-day" />
                          </Calendar.Cell>
                        )}
                      </For>
                    </Calendar.GridRow>
                  )}
                </For>
              </Calendar.GridBody>
            </>
          )}
        </Calendar.Grid>
      </Calendar.Root>
      <p class="muted">
        {locale()}, {current().dir === 'rtl' ? 'right to left' : 'left to right'}, weeks start on{' '}
        {monday() ? 'Monday' : current().weekStart}
      </p>
    </div>
  )
}
