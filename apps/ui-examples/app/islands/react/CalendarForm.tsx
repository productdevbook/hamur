import * as React from 'react'
import { Calendar } from '@hamur/ui-react/calendar'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'

export default function CalendarFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="arrival" className="field">
        <Field.Label className="calendar-label">Arrival</Field.Label>
        <Calendar.Root className="calendar" locale="en-US" today="2026-11-07" required>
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
                        <Calendar.Cell key={day.date} date={day.date} className="calendar-cell">
                          <Calendar.Day className="calendar-day" />
                        </Calendar.Cell>
                      ))}
                    </Calendar.GridRow>
                  ))}
                </Calendar.GridBody>
              </>
            )}
          </Calendar.Grid>
        </Calendar.Root>
        <Field.Error className="error" />
      </Field.Root>
      <button className="button" type="submit">
        Book
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
