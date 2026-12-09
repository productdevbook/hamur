import * as React from 'react'
import { Calendar } from '@hamur/ui-react/calendar'
import { DateRangePicker } from '@hamur/ui-react/date-range-picker'
import { Field } from '@hamur/ui-react/field'

export default function DateRangePickerTwoMonthsExample() {
  const [trip, setTrip] = React.useState<{ start: string; end: string } | null>(null)
  return (
    <div className="stack">
      <Field.Root className="field">
        <Field.Label>Trip</Field.Label>
        <DateRangePicker.Root
          locale="en-US"
          today="2026-11-07"
          visibleMonths={2}
          onValueChange={setTrip}
        >
          <DateRangePicker.Control className="date-field date-picker-control">
            <DateRangePicker.Input
              type="start"
              className="date-field-input date-range-picker-input"
            />
            <DateRangePicker.Separator className="date-range-picker-separator">
              –
            </DateRangePicker.Separator>
            <DateRangePicker.Input
              type="end"
              className="date-field-input date-range-picker-input"
            />
            <DateRangePicker.Trigger className="date-picker-trigger">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
              </svg>
            </DateRangePicker.Trigger>
          </DateRangePicker.Control>
          <DateRangePicker.Portal>
            <DateRangePicker.Positioner
              sideOffset={8}
              collisionPadding={{ top: 72, right: 8, bottom: 8, left: 8 }}
            >
              <DateRangePicker.Popup className="popover date-picker-popup">
                <DateRangePicker.Calendar className="calendar">
                  <div className="calendar-header">
                    <Calendar.PrevButton className="calendar-nav">‹</Calendar.PrevButton>
                    <Calendar.NextButton className="calendar-nav">›</Calendar.NextButton>
                  </div>
                  <div className="calendar-months">
                    {[0, 1].map((offset) => (
                      <div key={offset} className="calendar-month">
                        <Calendar.Heading offset={offset} className="calendar-heading" />
                        <Calendar.Grid offset={offset} className="calendar-grid">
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
                      </div>
                    ))}
                  </div>
                </DateRangePicker.Calendar>
              </DateRangePicker.Popup>
            </DateRangePicker.Positioner>
          </DateRangePicker.Portal>
        </DateRangePicker.Root>
      </Field.Root>
      <p className="muted">Trip: {trip ? `${trip.start} to ${trip.end}` : 'none'}</p>
    </div>
  )
}
