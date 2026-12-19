<script lang="ts">
  import { RangeCalendar } from '@hamur/ui-svelte/range-calendar'
  import { play } from './_play'

  const booked = ['2026-11-17', '2026-11-18']

  function isBlocked(date: string, anchor: string | null) {
    if (booked.includes(date)) return true
    if (anchor === null) return false
    const [from, to] = anchor < date ? [anchor, date] : [date, anchor]
    return booked.some((night) => night > from && night < to)
  }

  let stay = $state<{ start: string; end: string } | null>(null)
</script>

<div class="stack">
  <RangeCalendar.Root
    {...play('Root')}
    class="calendar"
    aria-label="Stay"
    aria-describedby="range-calendar-unavailable-rule"
    locale="en-US"
    today="2026-11-07"
    isDateUnavailable={isBlocked}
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
  <p id="range-calendar-unavailable-rule" class="muted">November 17 and 18 are booked. A stay cannot cross them.</p>
  <p class="muted">Stay: {stay ? `${stay.start} to ${stay.end}` : 'none'}</p>
</div>
