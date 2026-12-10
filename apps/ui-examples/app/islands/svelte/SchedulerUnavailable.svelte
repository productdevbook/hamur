<script lang="ts">
  import {
    Scheduler,
    type SchedulerEventData,
    type SchedulerRange,
  } from '@hamur/ui-svelte/scheduler'

  const events: SchedulerEventData[] = [
    { id: 'clinic', title: 'Clinic', start: '2026-11-10T09:00', end: '2026-11-10T11:00' },
    { id: 'rounds', title: 'Rounds', start: '2026-11-12T08:00', end: '2026-11-12T09:00' },
  ]
  const byId = new Map(events.map((event) => [event.id, event]))
  // The lunch hour every day, and Friday from noon.
  const isSlotUnavailable = (start: string) =>
    start.slice(11, 13) === '12' || (start.startsWith('2026-11-13') && start.slice(11) >= '12:00')
  const at = (value: string) => value.replace('T', ' ')
  let value = $state<SchedulerRange | null>(null)
</script>

<div class="stack">
  <Scheduler.Root
    class="scheduler"
    defaultView="workWeek"
    {events}
    {value}
    onValueChange={(next: SchedulerRange | null) => (value = next)}
    {isSlotUnavailable}
    locale="en-US"
    today="2026-11-10"
    now="2026-11-10T08:20"
    defaultDate="2026-11-10"
    minTime="08:00"
    maxTime="14:00"
  >
    <Scheduler.Grid class="scheduler-grid" aria-label="Book an appointment">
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
                    <Scheduler.Event event={byId.get(segment.id)!} {segment} class="scheduler-event">
                      {byId.get(segment.id)!.title}
                    </Scheduler.Event>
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
  <p class="muted scheduler-log">
    {value ? `Selected ${at(value.start)} to ${at(value.end)}` : 'Nothing selected'}
  </p>
</div>
