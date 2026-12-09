<script lang="ts">
  import { Calendar } from '@hamur/ui-svelte/calendar'
  import { play } from '../play'
</script>

<Calendar.Root
  class="calendar"
  aria-label="Delivery date"
  locale="en-US"
  today="2026-11-07"
  defaultValue="2026-11-12" {...play('Root')}
>
  <div class="calendar-header">
    <Calendar.PrevButton class="calendar-nav" {...play('PrevButton')}>‹</Calendar.PrevButton>
    <Calendar.Heading class="calendar-heading" {...play('Heading')} />
    <Calendar.NextButton class="calendar-nav" {...play('NextButton')}>›</Calendar.NextButton>
  </div>
  <Calendar.Grid class="calendar-grid" {...play('Grid')}>
    {#snippet children(grid)}
      <Calendar.GridHeader {...play('GridHeader')}>
        <Calendar.GridRow {...play('GridRow')}>
          {#each grid.weekdays as weekday (weekday.index)}
            <Calendar.HeaderCell weekday={weekday.index} class="calendar-weekday" {...play('HeaderCell')} />
          {/each}
        </Calendar.GridRow>
      </Calendar.GridHeader>
      <Calendar.GridBody {...play('GridBody')}>
        {#each grid.weeks as week, index (index)}
          <Calendar.GridRow {...play('GridRow')}>
            {#each week as day (day.date)}
              <Calendar.Cell date={day.date} class="calendar-cell" {...play('Cell')}>
                <Calendar.Day class="calendar-day" {...play('Day')} />
              </Calendar.Cell>
            {/each}
          </Calendar.GridRow>
        {/each}
      </Calendar.GridBody>
    {/snippet}
  </Calendar.Grid>
</Calendar.Root>
