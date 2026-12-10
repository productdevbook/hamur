<script lang="ts">
  import { Scheduler, type SchedulerEventData } from '@hamur/ui-svelte/scheduler'

  const events: SchedulerEventData[] = [
    { id: 'kickoff', title: 'Kickoff', start: '2026-11-02T09:00', end: '2026-11-02T10:00' },
    { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
    { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
    { id: 'lunch', title: 'Lunch', start: '2026-11-10T12:00', end: '2026-11-10T13:00' },
    { id: 'demo', title: 'Demo', start: '2026-11-10T16:00', end: '2026-11-10T17:00' },
    { id: 'offsite', title: 'Team offsite', start: '2026-11-12', end: '2026-11-14', allDay: true },
    { id: 'launch', title: 'Launch', start: '2026-11-19T15:00', end: '2026-11-19T16:00' },
    { id: 'party', title: 'Party', start: '2026-11-27T18:00', end: '2026-11-27T21:00' },
  ]
  const byId = new Map(events.map((event) => [event.id, event]))
  const PER_CELL = 2
  let expanded = $state<string | null>(null)
</script>

<Scheduler.Root
  class="scheduler"
  defaultView="month"
  {events}
  locale="en-US"
  today="2026-11-10"
  now="2026-11-10T10:40"
  defaultDate="2026-11-10"
>
  <div class="scheduler-toolbar">
    <Scheduler.PrevButton class="button button-square">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
        <path d="m15 18-6-6 6-6" />
      </svg>
    </Scheduler.PrevButton>
    <Scheduler.NextButton class="button button-square">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
        <path d="m9 18 6-6-6-6" />
      </svg>
    </Scheduler.NextButton>
    <Scheduler.Heading class="scheduler-heading" />
  </div>
  <Scheduler.Grid class="scheduler-grid">
    {#snippet children(grid)}
      <Scheduler.GridHeader>
        <Scheduler.GridRow class="scheduler-row">
          {#each grid.weekdays as weekday (weekday.index)}
            <Scheduler.HeaderCell weekday={weekday.index} class="scheduler-header-cell" />
          {/each}
        </Scheduler.GridRow>
      </Scheduler.GridHeader>
      <Scheduler.GridBody>
        {#each grid.weeks as week (week.days[0].date)}
          <Scheduler.GridRow class="scheduler-row">
            {#each week.days as day (day.date)}
              {@const shown = expanded === day.date ? day.events : day.events.slice(0, PER_CELL)}
              <Scheduler.Slot date={day.date} class="scheduler-cell">
                <span class="scheduler-cell-day">{Number(day.date.slice(8))}</span>
                {#each shown as segment (`${segment.id}@${segment.date}`)}
                  <Scheduler.Event event={byId.get(segment.id)!} {segment} class="scheduler-event">
                    {byId.get(segment.id)!.title}
                  </Scheduler.Event>
                {/each}
                {#if shown.length < day.events.length}
                  <Scheduler.MoreButton
                    date={day.date}
                    count={day.events.length - shown.length}
                    class="scheduler-more"
                    onclick={() => (expanded = day.date)}
                  >
                    +{day.events.length - shown.length}
                  </Scheduler.MoreButton>
                {/if}
              </Scheduler.Slot>
            {/each}
          </Scheduler.GridRow>
        {/each}
      </Scheduler.GridBody>
    {/snippet}
  </Scheduler.Grid>
</Scheduler.Root>
