<script lang="ts">
  import { Calendar } from '@hamur/ui-svelte/calendar'
</script>

<Calendar.Root
  class="calendar"
  aria-label="Departure"
  locale="en-US"
  today="2026-11-07"
  visibleMonths={2}
  defaultValue="2026-11-20"
>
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
</Calendar.Root>
