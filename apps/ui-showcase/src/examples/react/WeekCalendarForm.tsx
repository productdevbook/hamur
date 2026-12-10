import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { WeekCalendar } from '@hamur/ui-react/week-calendar'

export default function WeekCalendarFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="week" className="field">
        <Field.Label className="calendar-label">Reporting week</Field.Label>
        <WeekCalendar.Root className="calendar" locale="en-US" today="2026-11-11" required>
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
        </WeekCalendar.Root>
        <Field.Error className="error" />
      </Field.Root>
      <button className="button" type="submit">
        Submit
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
