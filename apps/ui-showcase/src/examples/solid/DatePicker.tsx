import { For } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'
import { DatePicker } from '@hamur/ui-solid/date-picker'
import { Field } from '@hamur/ui-solid/field'
import { play } from '../play'

export default function DatePickerExample() {
  return (
    <Field.Root class="field">
      <Field.Label>Due date</Field.Label>
      <DatePicker.Root locale="en-US" today="2026-11-07" {...play('Root')}>
        <DatePicker.Control class="date-field date-picker-control" {...play('Control')}>
          <DatePicker.Input class="date-field-input" {...play('Input')}>
            {({ segments }) => (
              <For each={segments}>
                {(segment) => (
                  <DatePicker.Segment
                    segment={segment}
                    class="date-field-segment"
                    {...play('Segment')}
                  />
                )}
              </For>
            )}
          </DatePicker.Input>
          <DatePicker.Clear class="date-field-clear" {...play('Clear')}>
            ×
          </DatePicker.Clear>
          <DatePicker.Trigger class="date-picker-trigger" {...play('Trigger')}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </DatePicker.Trigger>
        </DatePicker.Control>
        <DatePicker.Portal {...play('Portal')}>
          <DatePicker.Positioner sideOffset={8} {...play('Positioner')}>
            <DatePicker.Popup class="popover date-picker-popup" {...play('Popup')}>
              <DatePicker.Calendar class="calendar" {...play('Calendar')}>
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
                              <Calendar.HeaderCell
                                weekday={weekday.index}
                                class="calendar-weekday"
                              />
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
              </DatePicker.Calendar>
              <DatePicker.Close class="button date-picker-close" {...play('Close')}>
                Close
              </DatePicker.Close>
            </DatePicker.Popup>
          </DatePicker.Positioner>
        </DatePicker.Portal>
      </DatePicker.Root>
    </Field.Root>
  )
}
