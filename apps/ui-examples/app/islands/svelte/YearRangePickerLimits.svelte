<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { YearRangeCalendar } from '@hamur/ui-svelte/year-range-calendar'
  import { YearRangePicker } from '@hamur/ui-svelte/year-range-picker'
  import { play } from './_play'

  let years = $state<{ start: string; end: string } | null>(null)
</script>

<div class="stack">
  <Field.Root name="fiscal" class="field">
    <Field.Label>Fiscal years</Field.Label>
    <YearRangePicker.Root
      locale="en-US"
      today="2026-11-07"
      min="2012"
      max="2020"
      onValueChange={(next: { start: string; end: string } | null) => (years = next)}
      {...play('Root')}
    >
      <YearRangePicker.Control class="date-field date-picker-control" {...play('Control')}>
        <YearRangePicker.Input type="start" class="date-field-input date-range-picker-input" {...play('Input')} />
        <YearRangePicker.Separator class="date-range-picker-separator" {...play('Separator')}>–</YearRangePicker.Separator>
        <YearRangePicker.Input type="end" class="date-field-input date-range-picker-input" {...play('Input')} />
        <YearRangePicker.Clear class="date-field-clear" {...play('Clear')}>×</YearRangePicker.Clear>
        <YearRangePicker.Trigger class="date-picker-trigger" {...play('Trigger')}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
          </svg>
        </YearRangePicker.Trigger>
      </YearRangePicker.Control>
      <YearRangePicker.Portal {...play('Portal')}>
        <YearRangePicker.Positioner sideOffset={8} {...play('Positioner')}>
          <YearRangePicker.Popup class="popover date-picker-popup" {...play('Popup')}>
            <YearRangePicker.Calendar class="calendar" {...play('Calendar')}>
              <div class="calendar-header">
                <YearRangeCalendar.PrevButton class="calendar-nav">‹</YearRangeCalendar.PrevButton>
                <YearRangeCalendar.Heading class="calendar-heading" />
                <YearRangeCalendar.NextButton class="calendar-nav">›</YearRangeCalendar.NextButton>
              </div>
              <YearRangeCalendar.YearGrid class="calendar-grid">
                {#snippet children(grid)}
                  <YearRangeCalendar.GridBody>
                    {#each grid.rows as row, index (index)}
                      <YearRangeCalendar.GridRow>
                        {#each row as cell (cell.year)}
                          <YearRangeCalendar.Cell year={cell.year} class="calendar-cell calendar-period-cell">
                            <YearRangeCalendar.Year class="calendar-period" />
                          </YearRangeCalendar.Cell>
                        {/each}
                      </YearRangeCalendar.GridRow>
                    {/each}
                  </YearRangeCalendar.GridBody>
                {/snippet}
              </YearRangeCalendar.YearGrid>
            </YearRangePicker.Calendar>
            <YearRangePicker.Close class="button date-picker-close" {...play('Close')}>Close</YearRangePicker.Close>
          </YearRangePicker.Popup>
        </YearRangePicker.Positioner>
      </YearRangePicker.Portal>
    </YearRangePicker.Root>
  </Field.Root>
  <p class="muted">Fiscal years: {years ? `${years.start} to ${years.end}` : 'none'}</p>
</div>
