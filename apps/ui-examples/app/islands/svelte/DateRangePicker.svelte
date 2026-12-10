<script lang="ts">
  import { Calendar } from '@hamur/ui-svelte/calendar'
  import { DateRangePicker } from '@hamur/ui-svelte/date-range-picker'
  import { Field } from '@hamur/ui-svelte/field'
  import { play } from './_play'

  let stay = $state<{ start: string; end: string } | null>(null)
</script>

<div class="stack">
  <Field.Root class="field">
    <Field.Label>Stay</Field.Label>
    <DateRangePicker.Root
      locale="en-US"
      today="2026-11-07"
      {...play('Root', { onValueChange: (next: { start: string; end: string } | null) => (stay = next) })}
    >
      <DateRangePicker.Control class="date-field date-picker-control" {...play('Control')}>
        <DateRangePicker.Input type="start" class="date-field-input date-range-picker-input" {...play('Input')} />
        <DateRangePicker.Separator class="date-range-picker-separator" {...play('Separator')}>–</DateRangePicker.Separator>
        <DateRangePicker.Input {...play('Input')} type="end" class="date-field-input date-range-picker-input" />
        <DateRangePicker.Clear class="date-field-clear" {...play('Clear')}>×</DateRangePicker.Clear>
        <DateRangePicker.Trigger class="date-picker-trigger" {...play('Trigger')}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
          </svg>
        </DateRangePicker.Trigger>
      </DateRangePicker.Control>
      <DateRangePicker.Portal {...play('Portal')}>
        <DateRangePicker.Positioner sideOffset={8} {...play('Positioner')}>
          <DateRangePicker.Popup class="popover date-picker-popup" {...play('Popup')}>
            <DateRangePicker.Calendar class="calendar" {...play('Calendar')}>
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
            </DateRangePicker.Calendar>
            <DateRangePicker.Close class="button date-picker-close" {...play('Close')}>Close</DateRangePicker.Close>
          </DateRangePicker.Popup>
        </DateRangePicker.Positioner>
      </DateRangePicker.Portal>
    </DateRangePicker.Root>
  </Field.Root>
  <p class="muted">Stay: {stay ? `${stay.start} to ${stay.end}` : 'none'}</p>
</div>
