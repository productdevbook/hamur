<script lang="ts">
  import { Scheduler } from '../../../src/scheduler'
  import type { SchedulerEventData } from '../../../src/scheduler'

  const events: SchedulerEventData[] = [
    { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  ]
</script>

<!-- The decisions' rendered markup: `day`, 09:00 to 10:00, one event with its handles. -->
<Scheduler.Root
  defaultView="day"
  defaultDate="2026-11-10"
  today="2026-11-10"
  now="2026-11-10T09:10"
  minTime="09:00"
  maxTime="10:00"
  {events}
>
  <Scheduler.Heading />
  <Scheduler.PrevButton>‹</Scheduler.PrevButton>
  <Scheduler.TodayButton>Today</Scheduler.TodayButton>
  <Scheduler.NextButton>›</Scheduler.NextButton>
  <Scheduler.Grid>
    {#snippet children(grid)}
      <Scheduler.GridHeader>
        <Scheduler.GridRow>
          <Scheduler.HeaderCell />
          {#each grid.days as day (day.date)}
            <Scheduler.HeaderCell date={day.date} />
          {/each}
        </Scheduler.GridRow>
        <Scheduler.GridRow>
          <Scheduler.RowHeader />
          {#each grid.allDay as cell (cell.date)}
            <Scheduler.Slot date={cell.date} />
          {/each}
        </Scheduler.GridRow>
      </Scheduler.GridHeader>
      <Scheduler.GridBody>
        {#each grid.rows as row (row.time)}
          <Scheduler.GridRow>
            <Scheduler.RowHeader time={row.hourStart ? row.time : undefined} />
            {#each row.slots as slot, dayIndex (slot.start)}
              <Scheduler.Slot start={slot.start}>
                {#each slot.events as segment (segment.id)}
                  {@const event = events.find((entry) => entry.id === segment.id)!}
                  <Scheduler.Event {event} {segment}>{event.title}</Scheduler.Event>
                  <Scheduler.MoveHandle {event} {segment} />
                  <Scheduler.ResizeHandle {event} {segment} edge="start" />
                  <Scheduler.ResizeHandle {event} {segment} edge="end" />
                {/each}
                {#if grid.now && grid.now.date === grid.days[dayIndex].date && row === grid.rows[0]}
                  <Scheduler.NowIndicator />
                {/if}
              </Scheduler.Slot>
            {/each}
          </Scheduler.GridRow>
        {/each}
      </Scheduler.GridBody>
    {/snippet}
  </Scheduler.Grid>
</Scheduler.Root>
