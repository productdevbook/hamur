<script lang="ts">
  import { RangeCalendar } from '@hamur/ui-svelte/range-calendar'
  import { play } from './_play'

  let trip = $state({ start: '2026-11-26', end: '2026-12-03' })
</script>

<div class="stack">
  <RangeCalendar.Root
    {...play('Root')}
    class="calendar"
    aria-label="Trip"
    locale="en-US"
    today="2026-11-07"
    visibleMonths={2}
    defaultValue={{ start: '2026-11-26', end: '2026-12-03' }}
    onValueChange={(next: { start: string; end: string }) => (trip = next)}
  >
    <div class="calendar-header">
      <RangeCalendar.PrevButton {...play('PrevButton')} class="calendar-nav">‹</RangeCalendar.PrevButton>
      <RangeCalendar.NextButton {...play('NextButton')} class="calendar-nav">›</RangeCalendar.NextButton>
    </div>
    <div class="calendar-months">
      {#each [0, 1] as offset (offset)}
        <div class="calendar-month">
          <RangeCalendar.Heading {...play('Heading')} {offset} class="calendar-heading" />
          <RangeCalendar.Grid {...play('Grid')} class="calendar-grid" {offset}>
            {#snippet children(grid)}
              <RangeCalendar.GridHeader {...play('GridHeader')}>
                <RangeCalendar.GridRow {...play('GridRow')}>
                  {#each grid.weekdays as weekday (weekday.index)}
                    <RangeCalendar.HeaderCell {...play('HeaderCell')} weekday={weekday.index} class="calendar-weekday" />
                  {/each}
                </RangeCalendar.GridRow>
              </RangeCalendar.GridHeader>
              <RangeCalendar.GridBody {...play('GridBody')}>
                {#each grid.weeks as week, index (index)}
                  <RangeCalendar.GridRow {...play('GridRow')}>
                    {#each week as day (day.date)}
                      <RangeCalendar.Cell {...play('Cell')} date={day.date} class="calendar-cell">
                        <RangeCalendar.Day {...play('Day')} class="calendar-day" />
                      </RangeCalendar.Cell>
                    {/each}
                  </RangeCalendar.GridRow>
                {/each}
              </RangeCalendar.GridBody>
            {/snippet}
          </RangeCalendar.Grid>
        </div>
      {/each}
    </div>
  </RangeCalendar.Root>
  <p class="muted">Trip: {trip.start} to {trip.end}</p>
</div>
