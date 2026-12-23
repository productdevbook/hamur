import { createSignal, For, Show } from 'solid-js'
import { AvailabilityGrid } from '@hamur/ui-solid/availability-grid'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'

export default function AvailabilityGridFormExample() {
  const [sent, setSent] = createSignal('')
  return (
    <Form
      class="availability-stack"
      onFormSubmit={(values) => setSent(JSON.stringify(values.interview))}
      onReset={() => setSent('')}
    >
      <Field.Root name="interview" class="field">
        <Field.Label>Times you can interview</Field.Label>
        <AvailabilityGrid.Root
          class="availability"
          days={[1, 2, 3, 4, 5]}
          minTime="09:00"
          maxTime="17:00"
          slotDuration={60}
          required
        >
          <AvailabilityGrid.Grid class="availability-table">
            {(layout) => (
              <>
                <AvailabilityGrid.GridHeader>
                  <AvailabilityGrid.GridRow>
                    <td />
                    <For each={layout.days}>
                      {(day) => <AvailabilityGrid.DayHeader day={day.day} />}
                    </For>
                  </AvailabilityGrid.GridRow>
                </AvailabilityGrid.GridHeader>
                <AvailabilityGrid.GridBody>
                  <For each={layout.rows}>
                    {(row) => (
                      <AvailabilityGrid.GridRow>
                        <AvailabilityGrid.TimeHeader time={row.time} />
                        <For each={layout.days}>
                          {(day) => <AvailabilityGrid.Cell day={day.day} time={row.time} />}
                        </For>
                      </AvailabilityGrid.GridRow>
                    )}
                  </For>
                </AvailabilityGrid.GridBody>
              </>
            )}
          </AvailabilityGrid.Grid>
        </AvailabilityGrid.Root>
        <Field.Error class="error" match="valueMissing">
          Paint at least one time.
        </Field.Error>
      </Field.Root>
      <div class="row">
        <button type="reset" class="button">
          Reset
        </button>
        <button type="submit" class="button">
          Send
        </button>
      </div>
      <Show when={sent()}>
        <pre class="output">{sent()}</pre>
      </Show>
    </Form>
  )
}
