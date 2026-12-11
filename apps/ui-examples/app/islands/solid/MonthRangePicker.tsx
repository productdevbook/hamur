import { createSignal, For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { MonthRangeCalendar } from '@hamur/ui-solid/month-range-calendar'
import { MonthRangePicker } from '@hamur/ui-solid/month-range-picker'
import { formatMonth } from '@hamur/ui-core'
import type { MonthRange, MonthString } from '@hamur/ui-core'
import { play } from './_play'

const month = (year: number, index: number) => {
  const date = new Date(Date.UTC(year, index, 1))
  return formatMonth({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 })
}
const parts = (today: MonthString) => today.split('-').map(Number) as [number, number]
const thisQuarter = (today: MonthString): MonthRange => {
  const [year, number] = parts(today)
  const first = Math.floor((number - 1) / 3) * 3
  return { start: month(year, first), end: month(year, first + 2) }
}
const lastSixMonths = (today: MonthString): MonthRange => {
  const [year, number] = parts(today)
  return { start: month(year, number - 6), end: today }
}

export default function MonthRangePickerExample() {
  const [period, setPeriod] = createSignal<{ start: string; end: string } | null>(null)
  return (
    <div class="stack">
      <Field.Root name="period" class="field">
        <Field.Label>Reporting period</Field.Label>
        <MonthRangePicker.Root
          locale="en-US"
          today="2026-11-07"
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
              <MonthRangePicker.Popup
                class="popover date-picker-popup date-picker-with-presets"
                {...play('Popup')}
              >
                <div role="group" aria-label="Presets" class="date-picker-presets">
                  <MonthRangePicker.Preset
                    class="date-picker-preset"
                    value={thisQuarter}
                    {...play('Preset')}
                  >
                    This quarter
                  </MonthRangePicker.Preset>
                  <MonthRangePicker.Preset
                    {...play('Preset')}
                    class="date-picker-preset"
                    value={lastSixMonths}
                  >
                    Last 6 months
                  </MonthRangePicker.Preset>
                </div>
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
      <p class="muted">Period: {period() ? `${period()!.start} to ${period()!.end}` : 'none'}</p>
    </div>
  )
}
