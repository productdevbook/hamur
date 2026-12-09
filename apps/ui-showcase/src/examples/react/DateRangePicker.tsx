import * as React from 'react'
import { Calendar } from '@hamur/ui-react/calendar'
import { DateRangePicker } from '@hamur/ui-react/date-range-picker'
import { Field } from '@hamur/ui-react/field'
import { play } from '../play'

export default function DateRangePickerExample() {
  const [stay, setStay] = React.useState<{ start: string; end: string } | null>(null)
  return (
    <div className="stack">
      <Field.Root className="field">
        <Field.Label>Stay</Field.Label>
        <DateRangePicker.Root
          locale="en-US"
          today="2026-11-07"
          {...play('Root', { onValueChange: setStay })}
        >
          <DateRangePicker.Control className="date-field date-picker-control" {...play('Control')}>
            <DateRangePicker.Input
              type="start"
              className="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <DateRangePicker.Separator
              className="date-range-picker-separator"
              {...play('Separator')}
            >
              –
            </DateRangePicker.Separator>
            <DateRangePicker.Input
              {...play('Input')}
              type="end"
              className="date-field-input date-range-picker-input"
            />
            <DateRangePicker.Clear className="date-field-clear" {...play('Clear')}>
              ×
            </DateRangePicker.Clear>
            <DateRangePicker.Trigger className="date-picker-trigger" {...play('Trigger')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
              </svg>
            </DateRangePicker.Trigger>
          </DateRangePicker.Control>
          <DateRangePicker.Portal {...play('Portal')}>
            <DateRangePicker.Positioner sideOffset={8} {...play('Positioner')}>
              <DateRangePicker.Popup className="popover date-picker-popup" {...play('Popup')}>
                <DateRangePicker.Calendar className="calendar" {...play('Calendar')}>
                  <div className="calendar-header">
                    <Calendar.PrevButton className="calendar-nav">‹</Calendar.PrevButton>
                    <Calendar.Heading className="calendar-heading" />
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
                </DateRangePicker.Calendar>
                <DateRangePicker.Close className="button date-picker-close" {...play('Close')}>
                  Close
                </DateRangePicker.Close>
              </DateRangePicker.Popup>
            </DateRangePicker.Positioner>
          </DateRangePicker.Portal>
        </DateRangePicker.Root>
      </Field.Root>
      <p className="muted">Stay: {stay ? `${stay.start} to ${stay.end}` : 'none'}</p>
    </div>
  )
}
