import { createSignal, For, Show } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'

export default function CalendarFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="arrival" class="field">
        <Field.Label class="calendar-label">Arrival</Field.Label>
        <Calendar.Root class="calendar" locale="en-US" today="2026-11-07" required>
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
        <Field.Error class="error" />
      </Field.Root>
      <button class="button" type="submit">
        Book
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
