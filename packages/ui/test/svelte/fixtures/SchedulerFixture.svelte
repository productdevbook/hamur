<script lang="ts">
  import {
    Scheduler,
    SchedulerAgenda,
    SchedulerAgendaDay,
    SchedulerAgendaHeading,
    SchedulerEmpty,
    SchedulerEvent,
    SchedulerGrid,
    SchedulerGridBody,
    SchedulerGridHeader,
    SchedulerGridRow,
    SchedulerHeaderCell,
    SchedulerHeading,
    SchedulerMoreButton,
    SchedulerMoveHandle,
    SchedulerNextButton,
    SchedulerNowIndicator,
    SchedulerPlaceholder,
    SchedulerPrevButton,
    SchedulerResizeHandle,
    SchedulerRowHeader,
    SchedulerSlot,
    SchedulerTodayButton,
  } from '../../../svelte/scheduler'
  import { day, events } from '../../scheduler-fixture.ts'

  let { view }: { view: 'day' | 'agenda' } = $props()

  const eventOf = (id: string) => events.find((event) => event.id === id)!
</script>

{#if view === 'day'}
  <Scheduler class="mt-7" view="day" defaultDate={day.today} {...day} {events}>
    <SchedulerHeading />
    <SchedulerPrevButton />
    <SchedulerTodayButton>Today</SchedulerTodayButton>
    <SchedulerNextButton />
    <SchedulerGrid>
      {#snippet children(grid)}
        <SchedulerGridHeader>
          <SchedulerGridRow>
            <SchedulerHeaderCell />
            {#each grid.days as d (d.date)}
              <SchedulerHeaderCell date={d.date} />
            {/each}
          </SchedulerGridRow>
          <SchedulerGridRow>
            <SchedulerRowHeader />
            {#each grid.allDay as cell (cell.date)}
              <SchedulerSlot date={cell.date}>
                <SchedulerMoreButton date={cell.date} count={2}>+2</SchedulerMoreButton>
              </SchedulerSlot>
            {/each}
          </SchedulerGridRow>
        </SchedulerGridHeader>
        <SchedulerGridBody>
          {#each grid.rows as row, rowIndex (row.time)}
            <SchedulerGridRow>
              <SchedulerRowHeader time={row.hourStart ? row.time : undefined} />
              {#each row.slots as s (s.start)}
                <SchedulerSlot start={s.start}>
                  {#each s.events as segment (segment.id)}
                    {@const event = eventOf(segment.id)}
                    <SchedulerEvent {event} {segment}>{event.title}</SchedulerEvent>
                    <SchedulerMoveHandle {event} {segment} />
                    <SchedulerResizeHandle {event} {segment} edge="end" />
                  {/each}
                  {#if grid.placeholder?.slot === s.start}
                    <SchedulerPlaceholder />
                  {/if}
                  {#if rowIndex === 0 && grid.now}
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
{:else}
  <Scheduler view="agenda" agendaDays={2} defaultDate={day.today} {...day} events={[]}>
    <SchedulerHeading />
    <SchedulerAgenda>
      {#snippet children(agenda)}
        {#each agenda.days as d (d.date)}
          <SchedulerAgendaDay date={d.date}>
            <SchedulerAgendaHeading />
          </SchedulerAgendaDay>
        {/each}
      {/snippet}
    </SchedulerAgenda>
    <SchedulerEmpty>No events</SchedulerEmpty>
  </Scheduler>
{/if}
