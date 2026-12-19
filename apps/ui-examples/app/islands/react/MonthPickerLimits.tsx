import { Field } from '@hamur/ui-react/field'
import { MonthCalendar } from '@hamur/ui-react/month-calendar'
import { MonthPicker } from '@hamur/ui-react/month-picker'
import { play } from './_play'

export default function MonthPickerLimitsExample() {
  return (
    <Field.Root name="invoice" className="field">
      <Field.Label>Invoice month</Field.Label>
      <MonthPicker.Root
        locale="en-US"
        today="2026-11-07"
        min="2026-03"
        max="2027-02"
        {...play('Root')}
      >
        <MonthPicker.Control className="date-field date-picker-control" {...play('Control')}>
          <MonthPicker.Input className="date-field-input" {...play('Input')}>
            {({ segments }) =>
              segments.map((segment) => (
                <MonthPicker.Segment
                  key={segment.index}
                  segment={segment}
                  className="date-field-segment"
                  {...play('Segment')}
                />
              ))
            }
          </MonthPicker.Input>
          <MonthPicker.Clear className="date-field-clear" {...play('Clear')}>
            ×
          </MonthPicker.Clear>
          <MonthPicker.Trigger className="date-picker-trigger" {...play('Trigger')}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </MonthPicker.Trigger>
        </MonthPicker.Control>
        <MonthPicker.Portal {...play('Portal')}>
          <MonthPicker.Positioner sideOffset={8} {...play('Positioner')}>
            <MonthPicker.Popup className="popover date-picker-popup" {...play('Popup')}>
              <MonthPicker.Calendar className="calendar" {...play('Calendar')}>
                <div className="calendar-header">
                  <MonthCalendar.PrevButton className="calendar-nav">‹</MonthCalendar.PrevButton>
                  <div className="calendar-caption">
                    <MonthCalendar.Heading className="calendar-heading" />
                    <MonthCalendar.ViewTrigger className="calendar-view-trigger">
                      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                        <path d="M2.5 4.5 6 8l3.5-3.5" />
                      </svg>
                    </MonthCalendar.ViewTrigger>
                  </div>
                  <MonthCalendar.NextButton className="calendar-nav">›</MonthCalendar.NextButton>
                </div>
                <MonthCalendar.MonthGrid className="calendar-grid">
                  {(grid) => (
                    <MonthCalendar.GridBody>
                      {grid.rows.map((row, index) => (
                        <MonthCalendar.GridRow key={index}>
                          {row.map((cell) => (
                            <MonthCalendar.Cell
                              key={cell.month}
                              month={cell.month}
                              className="calendar-cell calendar-period-cell"
                            >
                              <MonthCalendar.Month className="calendar-period" />
                            </MonthCalendar.Cell>
                          ))}
                        </MonthCalendar.GridRow>
                      ))}
                    </MonthCalendar.GridBody>
                  )}
                </MonthCalendar.MonthGrid>
                <MonthCalendar.YearGrid className="calendar-grid">
                  {(grid) => (
                    <MonthCalendar.GridBody>
                      {grid.rows.map((row, index) => (
                        <MonthCalendar.GridRow key={index}>
                          {row.map((cell) => (
                            <MonthCalendar.Cell
                              key={cell.year}
                              year={cell.year}
                              className="calendar-cell calendar-period-cell"
                            >
                              <MonthCalendar.Year className="calendar-period" />
                            </MonthCalendar.Cell>
                          ))}
                        </MonthCalendar.GridRow>
                      ))}
                    </MonthCalendar.GridBody>
                  )}
                </MonthCalendar.YearGrid>
              </MonthPicker.Calendar>
              <MonthPicker.Close className="button date-picker-close" {...play('Close')}>
                Close
              </MonthPicker.Close>
            </MonthPicker.Popup>
          </MonthPicker.Positioner>
        </MonthPicker.Portal>
      </MonthPicker.Root>
    </Field.Root>
  )
}
