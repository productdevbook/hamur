import { createSignal, For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { MonthRangeCalendar } from '@hamur/ui-solid/month-range-calendar'
import { MonthRangePicker } from '@hamur/ui-solid/month-range-picker'
import { play } from './_play'

export default function MonthRangePickerLimitsExample() {
  const [period, setPeriod] = createSignal<{ start: string; end: string } | null>(null)
  return (
    <div class="stack">
      <Field.Root name="window" class="field">
        <Field.Label>Planning window</Field.Label>
        <MonthRangePicker.Root
          locale="en-US"
          today="2026-11-07"
          min="2026-02"
          max="2026-10"
          onValueChange={setPeriod}
          {...play('Root')}
        >
          <MonthRangePicker.Control class="date-field date-picker-control" {...play('Control')}>
            <MonthRangePicker.Input
              type="start"
              class="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <MonthRangePicker.Separator class="date-range-picker-separator" {...play('Separator')}>
              –
            </MonthRangePicker.Separator>
            <MonthRangePicker.Input
              type="end"
              class="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <MonthRangePicker.Clear class="date-field-clear" {...play('Clear')}>
              ×
            </MonthRangePicker.Clear>
            <MonthRangePicker.Trigger class="date-picker-trigger" {...play('Trigger')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
              </svg>
            </MonthRangePicker.Trigger>
          </MonthRangePicker.Control>
          <MonthRangePicker.Portal {...play('Portal')}>
            <MonthRangePicker.Positioner sideOffset={8} {...play('Positioner')}>
              <MonthRangePicker.Popup class="popover date-picker-popup" {...play('Popup')}>
                <MonthRangePicker.Calendar class="calendar" {...play('Calendar')}>
                  <div class="calendar-header">
                    <MonthRangeCalendar.PrevButton class="calendar-nav">
                      ‹
                    </MonthRangeCalendar.PrevButton>
                    <MonthRangeCalendar.Heading class="calendar-heading" />
                    <MonthRangeCalendar.NextButton class="calendar-nav">
                      ›
                    </MonthRangeCalendar.NextButton>
                  </div>
                  <MonthRangeCalendar.MonthGrid class="calendar-grid">
                    {(grid) => (
                      <MonthRangeCalendar.GridBody>
                        <For each={grid.rows}>
                          {(row) => (
                            <MonthRangeCalendar.GridRow>
                              <For each={row}>
                                {(cell) => (
                                  <MonthRangeCalendar.Cell
                                    month={cell.month}
                                    class="calendar-cell calendar-period-cell"
                                  >
                                    <MonthRangeCalendar.Month class="calendar-period" />
                                  </MonthRangeCalendar.Cell>
                                )}
                              </For>
                            </MonthRangeCalendar.GridRow>
                          )}
                        </For>
                      </MonthRangeCalendar.GridBody>
                    )}
                  </MonthRangeCalendar.MonthGrid>
                </MonthRangePicker.Calendar>
              </MonthRangePicker.Popup>
            </MonthRangePicker.Positioner>
          </MonthRangePicker.Portal>
        </MonthRangePicker.Root>
      </Field.Root>
      <p class="muted">Window: {period() ? `${period()!.start} to ${period()!.end}` : 'none'}</p>
    </div>
  )
}
