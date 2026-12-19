import { createSignal, For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { YearRangeCalendar } from '@hamur/ui-solid/year-range-calendar'
import { YearRangePicker } from '@hamur/ui-solid/year-range-picker'
import { play } from './_play'

export default function YearRangePickerLimitsExample() {
  const [years, setYears] = createSignal<{ start: string; end: string } | null>(null)
  return (
    <div class="stack">
      <Field.Root name="fiscal" class="field">
        <Field.Label>Fiscal years</Field.Label>
        <YearRangePicker.Root
          locale="en-US"
          today="2026-11-07"
          min="2012"
          max="2020"
          onValueChange={setYears}
          {...play('Root')}
        >
          <YearRangePicker.Control class="date-field date-picker-control" {...play('Control')}>
            <YearRangePicker.Input
              type="start"
              class="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <YearRangePicker.Separator class="date-range-picker-separator" {...play('Separator')}>
              –
            </YearRangePicker.Separator>
            <YearRangePicker.Input
              type="end"
              class="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <YearRangePicker.Clear class="date-field-clear" {...play('Clear')}>
              ×
            </YearRangePicker.Clear>
            <YearRangePicker.Trigger class="date-picker-trigger" {...play('Trigger')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
              </svg>
            </YearRangePicker.Trigger>
          </YearRangePicker.Control>
          <YearRangePicker.Portal {...play('Portal')}>
            <YearRangePicker.Positioner sideOffset={8} {...play('Positioner')}>
              <YearRangePicker.Popup class="popover date-picker-popup" {...play('Popup')}>
                <YearRangePicker.Calendar class="calendar" {...play('Calendar')}>
                  <div class="calendar-header">
                    <YearRangeCalendar.PrevButton class="calendar-nav">
                      ‹
                    </YearRangeCalendar.PrevButton>
                    <YearRangeCalendar.Heading class="calendar-heading" />
                    <YearRangeCalendar.NextButton class="calendar-nav">
                      ›
                    </YearRangeCalendar.NextButton>
                  </div>
                  <YearRangeCalendar.YearGrid class="calendar-grid">
                    {(grid) => (
                      <YearRangeCalendar.GridBody>
                        <For each={grid.rows}>
                          {(row) => (
                            <YearRangeCalendar.GridRow>
                              <For each={row}>
                                {(cell) => (
                                  <YearRangeCalendar.Cell
                                    year={cell.year}
                                    class="calendar-cell calendar-period-cell"
                                  >
                                    <YearRangeCalendar.Year class="calendar-period" />
                                  </YearRangeCalendar.Cell>
                                )}
                              </For>
                            </YearRangeCalendar.GridRow>
                          )}
                        </For>
                      </YearRangeCalendar.GridBody>
                    )}
                  </YearRangeCalendar.YearGrid>
                </YearRangePicker.Calendar>
                <YearRangePicker.Close class="button date-picker-close" {...play('Close')}>
                  Close
                </YearRangePicker.Close>
              </YearRangePicker.Popup>
            </YearRangePicker.Positioner>
          </YearRangePicker.Portal>
        </YearRangePicker.Root>
      </Field.Root>
      <p class="muted">Fiscal years: {years() ? `${years()!.start} to ${years()!.end}` : 'none'}</p>
    </div>
  )
}
