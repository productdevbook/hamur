<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { WeekCalendar } from '@hamur/ui-svelte/week-calendar'

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="week" class="field">
    <Field.Label class="calendar-label">Reporting week</Field.Label>
    <WeekCalendar.Root class="calendar" locale="en-US" today="2026-11-11" required>
    <div class="calendar-header">
      <WeekCalendar.PrevButton class="calendar-nav">‹</WeekCalendar.PrevButton>
      <WeekCalendar.Heading class="calendar-heading" />
      <WeekCalendar.NextButton class="calendar-nav">›</WeekCalendar.NextButton>
    </div>
    <WeekCalendar.Grid class="calendar-grid week-calendar-grid">
      {#snippet children(grid)}
        <WeekCalendar.GridHeader>
          <WeekCalendar.GridRow>
            <WeekCalendar.WeekNumberHeaderCell class="calendar-weekday">
              Wk
            </WeekCalendar.WeekNumberHeaderCell>
            {#each grid.weekdays as weekday (weekday.index)}
              <WeekCalendar.HeaderCell weekday={weekday.index} class="calendar-weekday" />
            {/each}
          </WeekCalendar.GridRow>
        </WeekCalendar.GridHeader>
        <WeekCalendar.GridBody>
          {#each grid.weeks as entry (entry.week.start)}
            <WeekCalendar.Row value={entry.week.start} class="week-calendar-row">
              <WeekCalendar.WeekNumber class="week-calendar-number" />
              {#each entry.days as day (day.date)}
                <WeekCalendar.Cell date={day.date} class="week-calendar-cell">
                  <WeekCalendar.Day class="calendar-day" />
                </WeekCalendar.Cell>
              {/each}
            </WeekCalendar.Row>
          {/each}
        </WeekCalendar.GridBody>
      {/snippet}
    </WeekCalendar.Grid>
    </WeekCalendar.Root>
    <Field.Error class="error" />
  </Field.Root>
  <button class="button" type="submit">Submit</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
