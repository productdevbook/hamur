<script lang="ts">
  import { AvailabilityGrid } from '@hamur/ui-svelte/availability-grid'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'

  let sent = $state('')
</script>

<Form
  class="availability-stack"
  onFormSubmit={(values) => (sent = JSON.stringify(values.interview))}
  onreset={() => (sent = '')}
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
        {#snippet children(layout)}
          <AvailabilityGrid.GridHeader>
            <AvailabilityGrid.GridRow>
              <td></td>
              {#each layout.days as day (day.day)}
                <AvailabilityGrid.DayHeader day={day.day} />
              {/each}
            </AvailabilityGrid.GridRow>
          </AvailabilityGrid.GridHeader>
          <AvailabilityGrid.GridBody>
            {#each layout.rows as row (row.time)}
              <AvailabilityGrid.GridRow>
                <AvailabilityGrid.TimeHeader time={row.time} />
                {#each layout.days as day (day.day)}
                  <AvailabilityGrid.Cell day={day.day} time={row.time} />
                {/each}
              </AvailabilityGrid.GridRow>
            {/each}
          </AvailabilityGrid.GridBody>
        {/snippet}
      </AvailabilityGrid.Grid>
    </AvailabilityGrid.Root>
    <Field.Error class="error" match="valueMissing">Paint at least one time.</Field.Error>
  </Field.Root>
  <div class="row">
    <button type="reset" class="button">Reset</button>
    <button type="submit" class="button">Send</button>
  </div>
  {#if sent}
    <pre class="output">{sent}</pre>
  {/if}
</Form>
