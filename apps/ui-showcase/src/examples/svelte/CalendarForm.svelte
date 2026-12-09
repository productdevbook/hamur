<script lang="ts">
  import { Calendar } from '@hamur/ui-svelte/calendar'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="arrival" class="field">
    <Field.Label class="calendar-label">Arrival</Field.Label>
    <Calendar.Root class="calendar" locale="en-US" today="2026-11-07" required>
      <div class="calendar-header">
        <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
        <Calendar.Heading class="calendar-heading" />
        <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
      </div>
      <Calendar.Grid class="calendar-grid">
        {#snippet children(grid)}
          <Calendar.GridHeader>
            <Calendar.GridRow>
              {#each grid.weekdays as weekday (weekday.index)}
                <Calendar.HeaderCell weekday={weekday.index} class="calendar-weekday" />
              {/each}
            </Calendar.GridRow>
          </Calendar.GridHeader>
          <Calendar.GridBody>
            {#each grid.weeks as week, index (index)}
              <Calendar.GridRow>
                {#each week as day (day.date)}
                  <Calendar.Cell date={day.date} class="calendar-cell">
                    <Calendar.Day class="calendar-day" />
                  </Calendar.Cell>
                {/each}
              </Calendar.GridRow>
            {/each}
          </Calendar.GridBody>
        {/snippet}
      </Calendar.Grid>
    </Calendar.Root>
    <Field.Error class="error" />
  </Field.Root>
  <button class="button" type="submit">Book</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
