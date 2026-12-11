import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { WeekCalendar } from '@hamur/ui-react/week-calendar'
import { WeekPicker } from '@hamur/ui-react/week-picker'

export default function WeekPickerFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="leave" className="field">
        <Field.Label>Week of leave</Field.Label>
        <WeekPicker.Root
          locale="en-US"
          today="2026-11-11"
          min="2026-11-08"
          max="2026-12-20"
          required
        >
          <WeekPicker.Trigger className="week-picker-trigger">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
            <WeekPicker.Value className="week-picker-value" />
          </WeekPicker.Trigger>
          <WeekPicker.Portal>
            <WeekPicker.Positioner sideOffset={8}>
              <WeekPicker.Popup className="popover date-picker-popup">
                <WeekPicker.Calendar className="calendar">
                  <div className="calendar-header">
                    <WeekCalendar.PrevButton className="calendar-nav">‹</WeekCalendar.PrevButton>
                    <WeekCalendar.Heading className="calendar-heading" />
                    <WeekCalendar.NextButton className="calendar-nav">›</WeekCalendar.NextButton>
                  </div>
                  <WeekCalendar.Grid className="calendar-grid week-calendar-grid">
                    {(grid) => (
                      <>
                        <WeekCalendar.GridHeader>
                          <WeekCalendar.GridRow>
                            <WeekCalendar.WeekNumberHeaderCell className="calendar-weekday">
                              Wk
                            </WeekCalendar.WeekNumberHeaderCell>
                            {grid.weekdays.map((weekday) => (
                              <WeekCalendar.HeaderCell
                                key={weekday.index}
                                weekday={weekday.index}
                                className="calendar-weekday"
                              />
                            ))}
                          </WeekCalendar.GridRow>
                        </WeekCalendar.GridHeader>
                        <WeekCalendar.GridBody>
                          {grid.weeks.map(({ week, days }) => (
                            <WeekCalendar.Row
                              key={week.start}
                              value={week.start}
                              className="week-calendar-row"
                            >
                              <WeekCalendar.WeekNumber className="week-calendar-number" />
                              {days.map((day) => (
                                <WeekCalendar.Cell
                                  key={day.date}
                                  date={day.date}
                                  className="week-calendar-cell"
                                >
                                  <WeekCalendar.Day className="calendar-day" />
                                </WeekCalendar.Cell>
                              ))}
                            </WeekCalendar.Row>
                          ))}
                        </WeekCalendar.GridBody>
                      </>
                    )}
                  </WeekCalendar.Grid>
                </WeekPicker.Calendar>
              </WeekPicker.Popup>
            </WeekPicker.Positioner>
          </WeekPicker.Portal>
        </WeekPicker.Root>
        <Field.Description className="muted">From November 8 to December 20.</Field.Description>
        <Field.Error className="error" />
      </Field.Root>
      <button className="button" type="submit">
        Submit
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
