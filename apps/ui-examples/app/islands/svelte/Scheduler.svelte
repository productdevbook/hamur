<script lang="ts">
  import {
    Scheduler,
    type SchedulerEventChange,
    type SchedulerEventData,
    type SchedulerView,
  } from '@hamur/ui-svelte/scheduler'
  import { Toggle } from '@hamur/ui-svelte/toggle'
  import { ToggleGroup } from '@hamur/ui-svelte/toggle-group'
  import { play } from './_play'

  let events = $state<SchedulerEventData[]>([
    { id: 'gym', title: 'Gym', start: '2026-11-09T08:00', end: '2026-11-09T09:00' },
    { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
    { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
    { id: 'lunch', title: 'Lunch', start: '2026-11-11T12:00', end: '2026-11-11T13:00' },
    { id: 'one-on-one', title: '1:1', start: '2026-11-12T11:00', end: '2026-11-12T11:30' },
    { id: 'offsite', title: 'Team offsite', start: '2026-11-13', end: '2026-11-14', allDay: true },
  ])
  const find = (id: string) => events.find((event) => event.id === id)!
  const onEventChange = (change: SchedulerEventChange) => {
    events = events.map((event) =>
      event.id === change.id ? { ...event, start: change.start, end: change.end } : event,
    )
  }
  let view = $state<SchedulerView>('week')
</script>

<Scheduler.Root
  class="scheduler"
  {view}
  {events}
  locale="en-US"
  today="2026-11-10"
  now="2026-11-10T10:40"
  defaultDate="2026-11-10"
  minTime="08:00"
  maxTime="15:00"
  {...play('Root', { onEventChange })}
>
  <div class="scheduler-toolbar">
    <Scheduler.PrevButton class="button button-square" {...play('PrevButton')}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
        <path d="m15 18-6-6 6-6" />
      </svg>
    </Scheduler.PrevButton>
    <Scheduler.TodayButton class="button" {...play('TodayButton')}>Today</Scheduler.TodayButton>
    <Scheduler.NextButton class="button button-square" {...play('NextButton')}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
        <path d="m9 18 6-6-6-6" />
      </svg>
    </Scheduler.NextButton>
    <Scheduler.Heading class="scheduler-heading" {...play('Heading')} />
    <ToggleGroup
      class="toggle-group"
      aria-label="View"
      value={[view]}
      onValueChange={(next: string[]) => {
        if (next[0]) view = next[0] as SchedulerView
      }}
    >
      <Toggle class="toggle" value="day">Day</Toggle>
      <Toggle class="toggle" value="workWeek">Work week</Toggle>
      <Toggle class="toggle" value="week">Week</Toggle>
    </ToggleGroup>
  </div>
  <Scheduler.Grid class="scheduler-grid" {...play('Grid')}>
    {#snippet children(grid)}
      <Scheduler.GridHeader {...play('GridHeader')}>
        <Scheduler.GridRow class="scheduler-row" {...play('GridRow')}>
          <Scheduler.HeaderCell {...play('HeaderCell')} class="scheduler-header-cell" />
          {#each grid.days as day (day.date)}
            <Scheduler.HeaderCell date={day.date} class="scheduler-header-cell" {...play('HeaderCell')} />
          {/each}
        </Scheduler.GridRow>
        <Scheduler.GridRow {...play('GridRow')} class="scheduler-row">
          <Scheduler.RowHeader class="scheduler-row-header" {...play('RowHeader')} />
          {#each grid.allDay as cell (cell.date)}
            <Scheduler.Slot {...play('Slot')} date={cell.date} class="scheduler-slot scheduler-all-day">
              {#each cell.events as segment (`${segment.id}@${segment.date}`)}
                <Scheduler.Event {...play('Event')} event={find(segment.id)} {segment} class="scheduler-event">
                  {find(segment.id).title}
                </Scheduler.Event>
              {/each}
            </Scheduler.Slot>
          {/each}
        </Scheduler.GridRow>
      </Scheduler.GridHeader>
      <Scheduler.GridBody {...play('GridBody')}>
        {#each grid.rows as row, rowIndex (row.time)}
          <Scheduler.GridRow {...play('GridRow')} class="scheduler-row">
            <Scheduler.RowHeader {...play('RowHeader')}
              time={row.hourStart ? row.time : undefined}
              class="scheduler-row-header"
            />
            {#each row.slots as slot, dayIndex (slot.start)}
              <Scheduler.Slot start={slot.start} class="scheduler-slot" {...play('Slot')}>
                {#each slot.events as segment (`${segment.id}@${segment.date}`)}
                  <Scheduler.Event
                    event={find(segment.id)}
                    {segment}
                    class="scheduler-event"
                    {...play('Event')}
                  >
                    {find(segment.id).title}
                  </Scheduler.Event>
                {/each}
                {#if grid.placeholder?.slot === slot.start}
                  <Scheduler.Placeholder {...play('Placeholder')} class="scheduler-placeholder" />
                {/if}
                {#if rowIndex === 0 && grid.now?.date === grid.days[dayIndex].date}
                  <Scheduler.NowIndicator class="scheduler-now" {...play('NowIndicator')} />
                {/if}
              </Scheduler.Slot>
            {/each}
          </Scheduler.GridRow>
        {/each}
      </Scheduler.GridBody>
    {/snippet}
  </Scheduler.Grid>
</Scheduler.Root>
