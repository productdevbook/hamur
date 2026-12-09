<script lang="ts">
  import { RangeCalendar } from '@hamur/ui-svelte/range-calendar'
  import { play } from '../play'

  let stay = $state({ start: '2026-11-10', end: '2026-11-13' })
</script>

<div class="stack">
  <RangeCalendar.Root {...play('Root')}
    class="calendar"
    aria-label="Stay"
    locale="en-US"
    today="2026-11-07"
    defaultValue={{ start: '2026-11-10', end: '2026-11-13' }}
    onValueChange={(next: { start: string; end: string }) => (stay = next)}
  >
    <div class="calendar-header">
      <RangeCalendar.PrevButton {...play('PrevButton')} class="calendar-nav">‹</RangeCalendar.PrevButton>
      <RangeCalendar.Heading {...play('Heading')} class="calendar-heading" />
      <RangeCalendar.NextButton {...play('NextButton')} class="calendar-nav">›</RangeCalendar.NextButton>
    </div>
    <RangeCalendar.Grid {...play('Grid')} class="calendar-grid">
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
  </RangeCalendar.Root>
  <p class="muted">Check-in {stay.start}, check-out {stay.end}</p>
</div>
