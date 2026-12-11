import { createSignal, For, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { WeekCalendar } from '@hamur/ui-solid/week-calendar'

export default function WeekCalendarFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="week" class="field">
        <Field.Label class="calendar-label">Reporting week</Field.Label>
        <WeekCalendar.Root class="calendar" locale="en-US" today="2026-11-11" required>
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
        <Field.Error class="error" />
      </Field.Root>
      <button class="button" type="submit">
        Submit
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
