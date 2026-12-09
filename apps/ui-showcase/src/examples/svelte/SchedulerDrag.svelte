<script lang="ts">
  import {
    Scheduler,
    type SchedulerEventChange,
    type SchedulerEventData,
  } from '@hamur/ui-svelte/scheduler'

  let events = $state<SchedulerEventData[]>([
    { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
    { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
    { id: 'focus', title: 'Focus time', start: '2026-11-11T10:00', end: '2026-11-11T12:00' },
    { id: 'retro', title: 'Retro', start: '2026-11-12T11:00', end: '2026-11-12T12:00' },
  ])
  let log = $state('Drag an event, or a handle at its edge.')
  const find = (id: string) => events.find((event) => event.id === id)!
  const at = (value: string) => value.replace('T', ' ')
  const onEventChange = (change: SchedulerEventChange) => {
    const title = find(change.id).title
    events = events.map((event) =>
      event.id === change.id ? { ...event, start: change.start, end: change.end } : event,
    )
    log = `${title}: ${at(change.start)} to ${at(change.end)}`
  }
</script>

<div class="stack">
  <Scheduler.Root
    class="scheduler"
    defaultView="workWeek"
    {events}
    {onEventChange}
    locale="en-US"
    today="2026-11-10"
    now="2026-11-10T08:20"
    defaultDate="2026-11-10"
    minTime="08:00"
    maxTime="13:00"
  >
    <Scheduler.Grid class="scheduler-grid" aria-label="Team week">
      {#snippet children(grid)}
        <Scheduler.GridHeader>
          <Scheduler.GridRow class="scheduler-row">
            <Scheduler.HeaderCell class="scheduler-header-cell" />
            {#each grid.days as day (day.date)}
              <Scheduler.HeaderCell date={day.date} class="scheduler-header-cell" />
            {/each}
          </Scheduler.GridRow>
        </Scheduler.GridHeader>
        <Scheduler.GridBody>
          {#each grid.rows as row (row.time)}
            <Scheduler.GridRow class="scheduler-row">
              <Scheduler.RowHeader
                time={row.hourStart ? row.time : undefined}
                class="scheduler-row-header"
              />
              {#each row.slots as slot (slot.start)}
                <Scheduler.Slot start={slot.start} class="scheduler-slot">
                  {#each slot.events as segment (`${segment.id}@${segment.date}`)}
                    {@const event = find(segment.id)}
                    <Scheduler.Event {event} {segment} class="scheduler-event">
                      {event.title}
                    </Scheduler.Event>
                    <Scheduler.MoveHandle {event} {segment} class="scheduler-handle scheduler-move" />
                    <Scheduler.ResizeHandle
                      {event}
                      {segment}
                      edge="start"
                      class="scheduler-handle scheduler-resize"
                    />
                    <Scheduler.ResizeHandle
                      {event}
                      {segment}
                      edge="end"
                      class="scheduler-handle scheduler-resize"
                    />
                  {/each}
                  {#if grid.placeholder?.slot === slot.start}
                    <Scheduler.Placeholder class="scheduler-placeholder" />
                  {/if}
                </Scheduler.Slot>
              {/each}
            </Scheduler.GridRow>
          {/each}
        </Scheduler.GridBody>
      {/snippet}
    </Scheduler.Grid>
  </Scheduler.Root>
  <p class="muted scheduler-log">{log}</p>
</div>
