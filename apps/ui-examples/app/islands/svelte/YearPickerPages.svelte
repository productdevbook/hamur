<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { YearCalendar } from '@hamur/ui-svelte/year-calendar'
  import { YearPicker } from '@hamur/ui-svelte/year-picker'
  import { play } from './_play'
</script>

<Field.Root name="graduation" class="field">
  <Field.Label>Graduation year</Field.Label>
  <YearPicker.Root locale="en-US" today="2026-11-07" yearsPerPage={6} columns={3} {...play('Root')}>
    <YearPicker.Control class="date-field date-picker-control" {...play('Control')}>
      <YearPicker.Input class="date-field-input" {...play('Input')}>
        {#snippet children({ segments })}
          {#each segments as segment (segment.index)}
            <YearPicker.Segment {segment} class="date-field-segment" {...play('Segment')} />
          {/each}
        {/snippet}
      </YearPicker.Input>
      <YearPicker.Clear class="date-field-clear" {...play('Clear')}>×</YearPicker.Clear>
      <YearPicker.Trigger class="date-picker-trigger" {...play('Trigger')}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
        </svg>
      </YearPicker.Trigger>
    </YearPicker.Control>
    <YearPicker.Portal {...play('Portal')}>
      <YearPicker.Positioner sideOffset={8} {...play('Positioner')}>
        <YearPicker.Popup class="popover date-picker-popup" {...play('Popup')}>
          <YearPicker.Calendar class="calendar" {...play('Calendar')}>
            <div class="calendar-header">
              <YearCalendar.PrevButton class="calendar-nav">‹</YearCalendar.PrevButton>
              <YearCalendar.Heading class="calendar-heading" />
              <YearCalendar.NextButton class="calendar-nav">›</YearCalendar.NextButton>
            </div>
            <YearCalendar.YearGrid class="calendar-grid">
              {#snippet children(grid)}
                <YearCalendar.GridBody>
                  {#each grid.rows as row, index (index)}
                    <YearCalendar.GridRow>
                      {#each row as cell (cell.year)}
                        <YearCalendar.Cell year={cell.year} class="calendar-cell calendar-period-cell">
                          <YearCalendar.Year class="calendar-period" />
                        </YearCalendar.Cell>
                      {/each}
                    </YearCalendar.GridRow>
                  {/each}
                </YearCalendar.GridBody>
              {/snippet}
            </YearCalendar.YearGrid>
          </YearPicker.Calendar>
          <YearPicker.Close class="button date-picker-close" {...play('Close')}>Close</YearPicker.Close>
        </YearPicker.Popup>
      </YearPicker.Positioner>
    </YearPicker.Portal>
  </YearPicker.Root>
</Field.Root>
