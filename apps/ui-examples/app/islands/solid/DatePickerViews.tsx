import { For } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'
import { DatePicker } from '@hamur/ui-solid/date-picker'
import { Field } from '@hamur/ui-solid/field'

export default function DatePickerViewsExample() {
  return (
    <Field.Root name="birthday" class="field">
      <Field.Label>Birth date</Field.Label>
      <DatePicker.Root
        locale="en-US"
        today="2026-11-07"
        max="2026-11-07"
        autoComplete="bday"
        views={['day', 'year']}
      >
        <DatePicker.Control class="date-field date-picker-control">
          <DatePicker.Input class="date-field-input" />
          <DatePicker.Trigger class="date-picker-trigger">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </DatePicker.Trigger>
        </DatePicker.Control>
        <DatePicker.Portal>
          <DatePicker.Positioner sideOffset={8}>
            <DatePicker.Popup class="popover date-picker-popup">
              <DatePicker.Calendar class="calendar">
                <div class="calendar-header">
                  <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
                  <div class="calendar-caption">
                    <Calendar.Heading class="calendar-heading" />
                    <Calendar.ViewTrigger class="calendar-view-trigger">
                      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                        <path d="M2.5 4.5 6 8l3.5-3.5" />
                      </svg>
                    </Calendar.ViewTrigger>
                  </div>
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
                <Calendar.YearGrid class="calendar-grid">
                  {(grid) => (
                    <Calendar.GridBody>
                      <For each={grid.rows}>
                        {(row) => (
                          <Calendar.GridRow>
                            <For each={row}>
                              {(cell) => (
                                <Calendar.Cell
                                  year={cell.year}
                                  class="calendar-cell calendar-period-cell"
                                >
                                  <Calendar.Year class="calendar-period" />
                                </Calendar.Cell>
                              )}
                            </For>
                          </Calendar.GridRow>
                        )}
                      </For>
                    </Calendar.GridBody>
                  )}
                </Calendar.YearGrid>
              </DatePicker.Calendar>
            </DatePicker.Popup>
          </DatePicker.Positioner>
        </DatePicker.Portal>
      </DatePicker.Root>
    </Field.Root>
  )
}
