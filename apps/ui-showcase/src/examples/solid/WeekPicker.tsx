import { For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { WeekCalendar } from '@hamur/ui-solid/week-calendar'
import { WeekPicker } from '@hamur/ui-solid/week-picker'
import { play } from '../play'

export default function WeekPickerExample() {
  return (
    <Field.Root class="field">
      <Field.Label>Reporting week</Field.Label>
      <WeekPicker.Root locale="en-US" today="2026-11-11" {...play('Root')}>
        <WeekPicker.Trigger class="week-picker-trigger" {...play('Trigger')}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
          </svg>
          <WeekPicker.Value class="week-picker-value" {...play('Value')} />
        </WeekPicker.Trigger>
        <WeekPicker.Portal {...play('Portal')}>
          <WeekPicker.Positioner sideOffset={8} {...play('Positioner')}>
            <WeekPicker.Popup class="popover date-picker-popup" {...play('Popup')}>
              <WeekPicker.Calendar class="calendar" {...play('Calendar')}>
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
              <WeekPicker.Close class="button date-picker-close" {...play('Close')}>
                Close
              </WeekPicker.Close>
            </WeekPicker.Popup>
          </WeekPicker.Positioner>
        </WeekPicker.Portal>
      </WeekPicker.Root>
    </Field.Root>
  )
}
