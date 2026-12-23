import * as React from 'react'
import { AvailabilityGrid } from '@hamur/ui-react/availability-grid'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'

export default function AvailabilityGridFormExample() {
  const [sent, setSent] = React.useState('')
  return (
    <Form
      className="availability-stack"
      onFormSubmit={(values) => setSent(JSON.stringify(values.interview))}
      onReset={() => setSent('')}
    >
      <Field.Root name="interview" className="field">
        <Field.Label>Times you can interview</Field.Label>
        <AvailabilityGrid.Root
          className="availability"
          days={[1, 2, 3, 4, 5]}
          minTime="09:00"
          maxTime="17:00"
          slotDuration={60}
          required
        >
          <AvailabilityGrid.Grid className="availability-table">
            {(layout) => (
              <>
                <AvailabilityGrid.GridHeader>
                  <AvailabilityGrid.GridRow>
                    <td />
                    {layout.days.map((day) => (
                      <AvailabilityGrid.DayHeader key={day.day} day={day.day} />
                    ))}
                  </AvailabilityGrid.GridRow>
                </AvailabilityGrid.GridHeader>
                <AvailabilityGrid.GridBody>
                  {layout.rows.map((row) => (
                    <AvailabilityGrid.GridRow key={row.time}>
                      <AvailabilityGrid.TimeHeader time={row.time} />
                      {layout.days.map((day) => (
                        <AvailabilityGrid.Cell key={day.day} day={day.day} time={row.time} />
                      ))}
                    </AvailabilityGrid.GridRow>
                  ))}
                </AvailabilityGrid.GridBody>
              </>
            )}
          </AvailabilityGrid.Grid>
        </AvailabilityGrid.Root>
        <Field.Error className="error" match="valueMissing">
          Paint at least one time.
        </Field.Error>
      </Field.Root>
      <div className="row">
        <button type="reset" className="button">
          Reset
        </button>
        <button type="submit" className="button">
          Send
        </button>
      </div>
      {sent ? <pre className="output">{sent}</pre> : null}
    </Form>
  )
}
