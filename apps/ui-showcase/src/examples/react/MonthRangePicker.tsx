import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { MonthRangeCalendar } from '@hamur/ui-react/month-range-calendar'
import { MonthRangePicker } from '@hamur/ui-react/month-range-picker'
import { formatMonth } from '@hamur/ui-core'
import type { MonthRange, MonthString } from '@hamur/ui-core'
import { play } from '../play'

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
  const [period, setPeriod] = React.useState<{ start: string; end: string } | null>(null)
  return (
    <div className="stack">
      <Field.Root name="period" className="field">
        <Field.Label>Reporting period</Field.Label>
        <MonthRangePicker.Root
          locale="en-US"
          today="2026-11-07"
          onValueChange={setPeriod}
          {...play('Root')}
        >
          <MonthRangePicker.Control className="date-field date-picker-control" {...play('Control')}>
            <MonthRangePicker.Input
              type="start"
              className="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <MonthRangePicker.Separator
              className="date-range-picker-separator"
              {...play('Separator')}
            >
              –
            </MonthRangePicker.Separator>
            <MonthRangePicker.Input
              type="end"
              className="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <MonthRangePicker.Clear className="date-field-clear" {...play('Clear')}>
              ×
            </MonthRangePicker.Clear>
            <MonthRangePicker.Trigger className="date-picker-trigger" {...play('Trigger')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
              </svg>
            </MonthRangePicker.Trigger>
          </MonthRangePicker.Control>
          <MonthRangePicker.Portal {...play('Portal')}>
            <MonthRangePicker.Positioner sideOffset={8} {...play('Positioner')}>
              <MonthRangePicker.Popup
                className="popover date-picker-popup date-picker-with-presets"
                {...play('Popup')}
              >
                <div role="group" aria-label="Presets" className="date-picker-presets">
                  <MonthRangePicker.Preset
                    className="date-picker-preset"
                    value={thisQuarter}
                    {...play('Preset')}
                  >
                    This quarter
                  </MonthRangePicker.Preset>
                  <MonthRangePicker.Preset
                    {...play('Preset')}
                    className="date-picker-preset"
                    value={lastSixMonths}
                  >
                    Last 6 months
                  </MonthRangePicker.Preset>
                </div>
                <MonthRangePicker.Calendar className="calendar" {...play('Calendar')}>
                  <div className="calendar-header">
                    <MonthRangeCalendar.PrevButton className="calendar-nav">
                      ‹
                    </MonthRangeCalendar.PrevButton>
                    <MonthRangeCalendar.Heading className="calendar-heading" />
                    <MonthRangeCalendar.NextButton className="calendar-nav">
                      ›
                    </MonthRangeCalendar.NextButton>
                  </div>
                  <MonthRangeCalendar.MonthGrid className="calendar-grid">
                    {(grid) => (
                      <MonthRangeCalendar.GridBody>
                        {grid.rows.map((row, index) => (
                          <MonthRangeCalendar.GridRow key={index}>
                            {row.map((cell) => (
                              <MonthRangeCalendar.Cell
                                key={cell.month}
                                month={cell.month}
                                className="calendar-cell calendar-period-cell"
                              >
                                <MonthRangeCalendar.Month className="calendar-period" />
                              </MonthRangeCalendar.Cell>
                            ))}
                          </MonthRangeCalendar.GridRow>
                        ))}
                      </MonthRangeCalendar.GridBody>
                    )}
                  </MonthRangeCalendar.MonthGrid>
                </MonthRangePicker.Calendar>
              </MonthRangePicker.Popup>
            </MonthRangePicker.Positioner>
          </MonthRangePicker.Portal>
        </MonthRangePicker.Root>
      </Field.Root>
      <p className="muted">Period: {period ? `${period.start} to ${period.end}` : 'none'}</p>
    </div>
  )
}
