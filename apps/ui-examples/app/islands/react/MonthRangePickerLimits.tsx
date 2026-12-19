import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { MonthRangeCalendar } from '@hamur/ui-react/month-range-calendar'
import { MonthRangePicker } from '@hamur/ui-react/month-range-picker'
import { play } from './_play'

export default function MonthRangePickerLimitsExample() {
  const [period, setPeriod] = React.useState<{ start: string; end: string } | null>(null)
  return (
    <div className="stack">
      <Field.Root name="window" className="field">
        <Field.Label>Planning window</Field.Label>
        <MonthRangePicker.Root
          locale="en-US"
          today="2026-11-07"
          min="2026-02"
          max="2026-10"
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
              <MonthRangePicker.Popup className="popover date-picker-popup" {...play('Popup')}>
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
      <p className="muted">Window: {period ? `${period.start} to ${period.end}` : 'none'}</p>
    </div>
  )
}
