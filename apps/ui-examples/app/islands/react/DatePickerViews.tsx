import { Calendar } from '@hamur/ui-react/calendar'
import { DatePicker } from '@hamur/ui-react/date-picker'
import { Field } from '@hamur/ui-react/field'

export default function DatePickerViewsExample() {
  return (
    <Field.Root name="birthday" className="field">
      <Field.Label>Birth date</Field.Label>
      <DatePicker.Root
        locale="en-US"
        today="2026-11-07"
        max="2026-11-07"
        autoComplete="bday"
        views={['day', 'year']}
      >
        <DatePicker.Control className="date-field date-picker-control">
          <DatePicker.Input className="date-field-input" />
          <DatePicker.Trigger className="date-picker-trigger">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </DatePicker.Trigger>
        </DatePicker.Control>
        <DatePicker.Portal>
          <DatePicker.Positioner sideOffset={8}>
            <DatePicker.Popup className="popover date-picker-popup">
              <DatePicker.Calendar className="calendar">
                <div className="calendar-header">
                  <Calendar.PrevButton className="calendar-nav">‹</Calendar.PrevButton>
                  <div className="calendar-caption">
                    <Calendar.Heading className="calendar-heading" />
                    <Calendar.ViewTrigger className="calendar-view-trigger">
                      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                        <path d="M2.5 4.5 6 8l3.5-3.5" />
                      </svg>
                    </Calendar.ViewTrigger>
                  </div>
                  <Calendar.NextButton className="calendar-nav">›</Calendar.NextButton>
                </div>
                <Calendar.Grid className="calendar-grid">
                  {(grid) => (
                    <>
                      <Calendar.GridHeader>
                        <Calendar.GridRow>
                          {grid.weekdays.map((weekday) => (
                            <Calendar.HeaderCell
                              key={weekday.index}
                              weekday={weekday.index}
                              className="calendar-weekday"
                            />
                          ))}
                        </Calendar.GridRow>
                      </Calendar.GridHeader>
                      <Calendar.GridBody>
                        {grid.weeks.map((week, index) => (
                          <Calendar.GridRow key={index}>
                            {week.map((day) => (
                              <Calendar.Cell
                                key={day.date}
                                date={day.date}
                                className="calendar-cell"
                              >
                                <Calendar.Day className="calendar-day" />
                              </Calendar.Cell>
                            ))}
                          </Calendar.GridRow>
                        ))}
                      </Calendar.GridBody>
                    </>
                  )}
                </Calendar.Grid>
                <Calendar.YearGrid className="calendar-grid">
                  {(grid) => (
                    <Calendar.GridBody>
                      {grid.rows.map((row, index) => (
                        <Calendar.GridRow key={index}>
                          {row.map((cell) => (
                            <Calendar.Cell
                              key={cell.year}
                              year={cell.year}
                              className="calendar-cell calendar-period-cell"
                            >
                              <Calendar.Year className="calendar-period" />
                            </Calendar.Cell>
                          ))}
                        </Calendar.GridRow>
                      ))}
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
