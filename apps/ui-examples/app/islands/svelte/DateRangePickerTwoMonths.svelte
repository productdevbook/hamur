<script lang="ts">
  import { Calendar } from '@hamur/ui-svelte/calendar'
  import { DateRangePicker } from '@hamur/ui-svelte/date-range-picker'
  import { Field } from '@hamur/ui-svelte/field'

  let trip = $state<{ start: string; end: string } | null>(null)
</script>

<div class="stack">
  <Field.Root class="field">
    <Field.Label>Trip</Field.Label>
    <DateRangePicker.Root
      locale="en-US"
      today="2026-11-07"
      visibleMonths={2}
      onValueChange={(next: { start: string; end: string } | null) => (trip = next)}
    >
      <DateRangePicker.Control class="date-field date-picker-control">
        <DateRangePicker.Input type="start" class="date-field-input date-range-picker-input" />
        <DateRangePicker.Separator class="date-range-picker-separator">–</DateRangePicker.Separator>
        <DateRangePicker.Input type="end" class="date-field-input date-range-picker-input" />
        <DateRangePicker.Trigger class="date-picker-trigger">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
          </svg>
        </DateRangePicker.Trigger>
      </DateRangePicker.Control>
      <DateRangePicker.Portal>
        <DateRangePicker.Positioner sideOffset={8} collisionPadding={{ top: 72, right: 8, bottom: 8, left: 8 }}>
          <DateRangePicker.Popup class="popover date-picker-popup">
            <DateRangePicker.Calendar class="calendar">
              <div class="calendar-header">
                <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
                <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
              </div>
              <div class="calendar-months">
                {#each [0, 1] as offset (offset)}
                  <div class="calendar-month">
                    <Calendar.Heading {offset} class="calendar-heading" />
                    <Calendar.Grid {offset} class="calendar-grid">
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
                  </div>
                {/each}
              </div>
            </DateRangePicker.Calendar>
          </DateRangePicker.Popup>
        </DateRangePicker.Positioner>
      </DateRangePicker.Portal>
    </DateRangePicker.Root>
  </Field.Root>
  <p class="muted">Trip: {trip ? `${trip.start} to ${trip.end}` : 'none'}</p>
</div>
