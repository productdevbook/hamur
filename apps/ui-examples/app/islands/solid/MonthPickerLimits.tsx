import { For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { MonthCalendar } from '@hamur/ui-solid/month-calendar'
import { MonthPicker } from '@hamur/ui-solid/month-picker'
import { play } from './_play'

export default function MonthPickerLimitsExample() {
  return (
    <Field.Root name="invoice" class="field">
      <Field.Label>Invoice month</Field.Label>
      <MonthPicker.Root
        locale="en-US"
        today="2026-11-07"
        min="2026-03"
        max="2027-02"
        {...play('Root')}
      >
        <MonthPicker.Control class="date-field date-picker-control" {...play('Control')}>
          <MonthPicker.Input class="date-field-input" {...play('Input')}>
            {({ segments }) => (
              <For each={segments}>
                {(segment) => (
                  <MonthPicker.Segment
                    segment={segment}
                    class="date-field-segment"
                    {...play('Segment')}
                  />
                )}
              </For>
            )}
          </MonthPicker.Input>
          <MonthPicker.Clear class="date-field-clear" {...play('Clear')}>
            ×
          </MonthPicker.Clear>
          <MonthPicker.Trigger class="date-picker-trigger" {...play('Trigger')}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </MonthPicker.Trigger>
        </MonthPicker.Control>
        <MonthPicker.Portal {...play('Portal')}>
          <MonthPicker.Positioner sideOffset={8} {...play('Positioner')}>
            <MonthPicker.Popup class="popover date-picker-popup" {...play('Popup')}>
              <MonthPicker.Calendar class="calendar" {...play('Calendar')}>
                <div class="calendar-header">
                  <MonthCalendar.PrevButton class="calendar-nav">‹</MonthCalendar.PrevButton>
                  <div class="calendar-caption">
                    <MonthCalendar.Heading class="calendar-heading" />
                    <MonthCalendar.ViewTrigger class="calendar-view-trigger">
                      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                        <path d="M2.5 4.5 6 8l3.5-3.5" />
                      </svg>
                    </MonthCalendar.ViewTrigger>
                  </div>
                  <MonthCalendar.NextButton class="calendar-nav">›</MonthCalendar.NextButton>
                </div>
                <MonthCalendar.MonthGrid class="calendar-grid">
                  {(grid) => (
                    <MonthCalendar.GridBody>
                      <For each={grid.rows}>
                        {(row) => (
                          <MonthCalendar.GridRow>
                            <For each={row}>
                              {(cell) => (
                                <MonthCalendar.Cell
                                  month={cell.month}
                                  class="calendar-cell calendar-period-cell"
                                >
                                  <MonthCalendar.Month class="calendar-period" />
                                </MonthCalendar.Cell>
                              )}
                            </For>
                          </MonthCalendar.GridRow>
                        )}
                      </For>
                    </MonthCalendar.GridBody>
                  )}
                </MonthCalendar.MonthGrid>
                <MonthCalendar.YearGrid class="calendar-grid">
                  {(grid) => (
                    <MonthCalendar.GridBody>
                      <For each={grid.rows}>
                        {(row) => (
                          <MonthCalendar.GridRow>
                            <For each={row}>
                              {(cell) => (
                                <MonthCalendar.Cell
                                  year={cell.year}
                                  class="calendar-cell calendar-period-cell"
                                >
                                  <MonthCalendar.Year class="calendar-period" />
                                </MonthCalendar.Cell>
                              )}
                            </For>
                          </MonthCalendar.GridRow>
                        )}
                      </For>
                    </MonthCalendar.GridBody>
                  )}
                </MonthCalendar.YearGrid>
              </MonthPicker.Calendar>
              <MonthPicker.Close class="button date-picker-close" {...play('Close')}>
                Close
              </MonthPicker.Close>
            </MonthPicker.Popup>
          </MonthPicker.Positioner>
        </MonthPicker.Portal>
      </MonthPicker.Root>
    </Field.Root>
  )
}
