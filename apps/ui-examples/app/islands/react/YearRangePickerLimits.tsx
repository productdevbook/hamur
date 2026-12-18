import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { YearRangeCalendar } from '@hamur/ui-react/year-range-calendar'
import { YearRangePicker } from '@hamur/ui-react/year-range-picker'
import { play } from './_play'

export default function YearRangePickerLimitsExample() {
  const [years, setYears] = React.useState<{ start: string; end: string } | null>(null)
  return (
    <div className="stack">
      <Field.Root name="fiscal" className="field">
        <Field.Label>Fiscal years</Field.Label>
        <YearRangePicker.Root
          locale="en-US"
          today="2026-11-07"
          min="2012"
          max="2020"
          onValueChange={setYears}
          {...play('Root')}
        >
          <YearRangePicker.Control className="date-field date-picker-control" {...play('Control')}>
            <YearRangePicker.Input
              type="start"
              className="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <YearRangePicker.Separator
              className="date-range-picker-separator"
              {...play('Separator')}
            >
              –
            </YearRangePicker.Separator>
            <YearRangePicker.Input
              type="end"
              className="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <YearRangePicker.Clear className="date-field-clear" {...play('Clear')}>
              ×
            </YearRangePicker.Clear>
            <YearRangePicker.Trigger className="date-picker-trigger" {...play('Trigger')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
              </svg>
            </YearRangePicker.Trigger>
          </YearRangePicker.Control>
          <YearRangePicker.Portal {...play('Portal')}>
            <YearRangePicker.Positioner sideOffset={8} {...play('Positioner')}>
              <YearRangePicker.Popup className="popover date-picker-popup" {...play('Popup')}>
                <YearRangePicker.Calendar className="calendar" {...play('Calendar')}>
                  <div className="calendar-header">
                    <YearRangeCalendar.PrevButton className="calendar-nav">
                      ‹
                    </YearRangeCalendar.PrevButton>
                    <YearRangeCalendar.Heading className="calendar-heading" />
                    <YearRangeCalendar.NextButton className="calendar-nav">
                      ›
                    </YearRangeCalendar.NextButton>
                  </div>
                  <YearRangeCalendar.YearGrid className="calendar-grid">
                    {(grid) => (
                      <YearRangeCalendar.GridBody>
                        {grid.rows.map((row, index) => (
                          <YearRangeCalendar.GridRow key={index}>
                            {row.map((cell) => (
                              <YearRangeCalendar.Cell
                                key={cell.year}
                                year={cell.year}
                                className="calendar-cell calendar-period-cell"
                              >
                                <YearRangeCalendar.Year className="calendar-period" />
                              </YearRangeCalendar.Cell>
                            ))}
                          </YearRangeCalendar.GridRow>
                        ))}
                      </YearRangeCalendar.GridBody>
                    )}
                  </YearRangeCalendar.YearGrid>
                </YearRangePicker.Calendar>
                <YearRangePicker.Close className="button date-picker-close" {...play('Close')}>
                  Close
                </YearRangePicker.Close>
              </YearRangePicker.Popup>
            </YearRangePicker.Positioner>
          </YearRangePicker.Portal>
        </YearRangePicker.Root>
      </Field.Root>
      <p className="muted">Fiscal years: {years ? `${years.start} to ${years.end}` : 'none'}</p>
    </div>
  )
}
