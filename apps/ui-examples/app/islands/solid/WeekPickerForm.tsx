import { createSignal, For, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { WeekCalendar } from '@hamur/ui-solid/week-calendar'
import { WeekPicker } from '@hamur/ui-solid/week-picker'

export default function WeekPickerFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="leave" class="field">
        <Field.Label>Week of leave</Field.Label>
        <WeekPicker.Root
          locale="en-US"
          today="2026-11-11"
          min="2026-11-08"
          max="2026-12-20"
          required
        >
          <WeekPicker.Trigger class="week-picker-trigger">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
            <WeekPicker.Value class="week-picker-value" />
          </WeekPicker.Trigger>
          <WeekPicker.Portal>
            <WeekPicker.Positioner sideOffset={8}>
              <WeekPicker.Popup class="popover date-picker-popup">
                <WeekPicker.Calendar class="calendar">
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
                                <WeekCalendar.HeaderCell
                                  weekday={weekday.index}
                                  class="calendar-weekday"
                                />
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
                </WeekPicker.Calendar>
              </WeekPicker.Popup>
            </WeekPicker.Positioner>
          </WeekPicker.Portal>
        </WeekPicker.Root>
        <Field.Description class="muted">From November 8 to December 20.</Field.Description>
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
