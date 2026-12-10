<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { WeekCalendar } from '@hamur/ui-svelte/week-calendar'
  import { WeekPicker } from '@hamur/ui-svelte/week-picker'

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="leave" class="field">
    <Field.Label>Week of leave</Field.Label>
    <WeekPicker.Root locale="en-US" today="2026-11-11" min="2026-11-08" max="2026-12-20" required>
      <WeekPicker.Trigger class="week-picker-trigger">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
        </svg>
        <WeekPicker.Value class="week-picker-value" />
      </WeekPicker.Trigger>
      <WeekPicker.Portal>
        <WeekPicker.Positioner sideOffset={8}>
          <WeekPicker.Popup class="popover date-picker-popup">
            <WeekPicker.Calendar class="calendar">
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
            </WeekPicker.Calendar>
          </WeekPicker.Popup>
        </WeekPicker.Positioner>
      </WeekPicker.Portal>
    </WeekPicker.Root>
    <Field.Description class="muted">From November 8 to December 20.</Field.Description>
    <Field.Error class="error" />
  </Field.Root>
  <button class="button" type="submit">Submit</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
