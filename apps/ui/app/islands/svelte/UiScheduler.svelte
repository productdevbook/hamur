<script lang="ts">
  import type { SchedulerEventChange, SchedulerEventData } from '@hamur/ui-svelte/scheduler'
  import {
    Scheduler,
    SchedulerEvent,
    SchedulerGrid,
    SchedulerGridBody,
    SchedulerGridHeader,
    SchedulerGridRow,
    SchedulerHeaderCell,
    SchedulerHeading,
    SchedulerMoveHandle,
    SchedulerNextButton,
    SchedulerNowIndicator,
    SchedulerPlaceholder,
    SchedulerPrevButton,
    SchedulerResizeHandle,
    SchedulerRowHeader,
    SchedulerSlot,
    SchedulerTodayButton,
  } from '@hamur/ui/svelte/scheduler/index.js'

  let events = $state<SchedulerEventData[]>([
    { id: 'planning', title: 'Planning', start: '2026-11-09T10:00', end: '2026-11-09T11:30' },
    { id: 'review', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
    { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
    { id: 'lunch', title: 'Team lunch', start: '2026-11-11T12:00', end: '2026-11-11T13:00' },
    { id: 'one-on-one', title: '1:1', start: '2026-11-12T14:00', end: '2026-11-12T14:30' },
    { id: 'offsite', title: 'Offsite', start: '2026-11-13', end: '2026-11-14', allDay: true },
  ])

  function move(change: SchedulerEventChange) {
    events = events.map((e) =>
      e.id === change.id ? { ...e, start: change.start, end: change.end } : e,
    )
  }

  const eventOf = (id: string) => events.find((e) => e.id === id)!
</script>

<Scheduler
  view="workWeek"
  defaultDate="2026-11-10"
  minTime="08:00"
  maxTime="18:00"
  scrollToTime="09:00"
  {events}
  onEventChange={move}
  class="w-4xl max-w-full [--scheduler-gutter:5rem]"
>
  <div class="flex items-center gap-2">
    <SchedulerHeading class="me-auto" />
    <SchedulerPrevButton />
    <SchedulerTodayButton>Today</SchedulerTodayButton>
    <SchedulerNextButton />
  </div>
  <SchedulerGrid class="max-h-96">
    {#snippet children(grid)}
      <SchedulerGridHeader class="min-w-4xl">
        <SchedulerGridRow>
          <SchedulerHeaderCell aria-label="Time" />
          {#each grid.days as day (day.date)}
            <SchedulerHeaderCell date={day.date} />
          {/each}
        </SchedulerGridRow>
        <SchedulerGridRow>
          <SchedulerRowHeader />
          {#each grid.allDay as cell (cell.date)}
            <SchedulerSlot date={cell.date}>
              {#each cell.events as segment (segment.id)}
                <SchedulerEvent event={eventOf(segment.id)} {segment}>
                  {eventOf(segment.id).title}
                </SchedulerEvent>
              {/each}
              {#if grid.placeholder?.slot === cell.date}
                <SchedulerPlaceholder />
              {/if}
            </SchedulerSlot>
          {/each}
        </SchedulerGridRow>
      </SchedulerGridHeader>
      <SchedulerGridBody class="min-w-4xl">
        {#each grid.rows as row, rowIndex (row.time)}
          <SchedulerGridRow>
            <SchedulerRowHeader time={row.hourStart ? row.time : undefined} />
            {#each row.slots as slot, dayIndex (slot.start)}
              <SchedulerSlot start={slot.start}>
                {#each slot.events as segment (segment.id)}
                  {@const event = eventOf(segment.id)}
                  <SchedulerEvent {event} {segment}>{event.title}</SchedulerEvent>
                  <SchedulerMoveHandle {event} {segment} />
                  <SchedulerResizeHandle {event} {segment} edge="start" />
                  <SchedulerResizeHandle {event} {segment} edge="end" />
                {/each}
                {#if grid.placeholder?.slot === slot.start}
                  <SchedulerPlaceholder />
                {/if}
                {#if rowIndex === 0 && grid.now?.date === grid.days[dayIndex].date}
                  <SchedulerNowIndicator />
                {/if}
              </SchedulerSlot>
            {/each}
          </SchedulerGridRow>
        {/each}
      </SchedulerGridBody>
    {/snippet}
  </SchedulerGrid>
</Scheduler>
