import { Field } from '@hamur/ui-react/field'
import { YearCalendar } from '@hamur/ui-react/year-calendar'
import { YearPicker } from '@hamur/ui-react/year-picker'
import { play } from './_play'

export default function YearPickerPagesExample() {
  return (
    <Field.Root name="graduation" className="field">
      <Field.Label>Graduation year</Field.Label>
      <YearPicker.Root
        locale="en-US"
        today="2026-11-07"
        yearsPerPage={6}
        columns={3}
        {...play('Root')}
      >
        <YearPicker.Control className="date-field date-picker-control" {...play('Control')}>
          <YearPicker.Input className="date-field-input" {...play('Input')}>
            {({ segments }) =>
              segments.map((segment) => (
                <YearPicker.Segment
                  key={segment.index}
                  segment={segment}
                  className="date-field-segment"
                  {...play('Segment')}
                />
              ))
            }
          </YearPicker.Input>
          <YearPicker.Clear className="date-field-clear" {...play('Clear')}>
            ×
          </YearPicker.Clear>
          <YearPicker.Trigger className="date-picker-trigger" {...play('Trigger')}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </YearPicker.Trigger>
        </YearPicker.Control>
        <YearPicker.Portal {...play('Portal')}>
          <YearPicker.Positioner sideOffset={8} {...play('Positioner')}>
            <YearPicker.Popup className="popover date-picker-popup" {...play('Popup')}>
              <YearPicker.Calendar className="calendar" {...play('Calendar')}>
                <div className="calendar-header">
                  <YearCalendar.PrevButton className="calendar-nav">‹</YearCalendar.PrevButton>
                  <YearCalendar.Heading className="calendar-heading" />
                  <YearCalendar.NextButton className="calendar-nav">›</YearCalendar.NextButton>
                </div>
                <YearCalendar.YearGrid className="calendar-grid">
                  {(grid) => (
                    <YearCalendar.GridBody>
                      {grid.rows.map((row, index) => (
                        <YearCalendar.GridRow key={index}>
                          {row.map((cell) => (
                            <YearCalendar.Cell
                              key={cell.year}
                              year={cell.year}
                              className="calendar-cell calendar-period-cell"
                            >
                              <YearCalendar.Year className="calendar-period" />
                            </YearCalendar.Cell>
                          ))}
                        </YearCalendar.GridRow>
                      ))}
                    </YearCalendar.GridBody>
                  )}
                </YearCalendar.YearGrid>
              </YearPicker.Calendar>
              <YearPicker.Close className="button date-picker-close" {...play('Close')}>
                Close
              </YearPicker.Close>
            </YearPicker.Popup>
          </YearPicker.Positioner>
        </YearPicker.Portal>
      </YearPicker.Root>
    </Field.Root>
  )
}
