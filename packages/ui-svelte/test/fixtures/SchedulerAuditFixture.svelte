<script lang="ts">
  import { untrack } from 'svelte'
  import { Scheduler } from '../../src/scheduler'
  import type { SchedulerEventData } from '../../src/scheduler'

  const EVENTS: SchedulerEventData[] = [
    { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
    { id: 'review', title: 'Review', start: '2026-11-11T09:00', end: '2026-11-11T10:00' },
  ]

  let {
    variant = 'time',
    root = {},
    heading = {},
    prev = {},
    next = {},
    todayButton = {},
    grid = {},
    row = {},
    headerCell = {},
    rowHeader = {},
    slot = {},
    eventPart = {},
    moveHandle = {},
    resizeHandle = {},
    placeholder = {},
    nowIndicator = {},
    moreButton = {},
    agenda = {},
    agendaDay = {},
    agendaHeading = {},
    empty = {},
    events = EVENTS,
    renderPart = '',
    prevChildren = '‹',
    onAction,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = [
    'root',
    'heading',
    'prev',
    'today',
    'next',
    'grid',
    'gridHeader',
    'gridBody',
    'row',
    'headerCell',
    'rowHeader',
    'slot',
    'event',
    'move',
    'resize',
    'placeholder',
    'now',
    'more',
    'agenda',
    'agendaDay',
    'agendaHeading',
    'empty',
  ]
  let refs = $state<Record<string, any>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
  const find = (id: string) => events.find((entry: SchedulerEventData) => entry.id === id)!
  const base = {
    defaultView: 'day',
    defaultDate: '2026-11-10',
    today: '2026-11-10',
    now: '2026-11-10T09:10',
    minTime: '09:00',
    maxTime: '11:00',
    locale: 'en-US',
  }
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.view ?? state.count ?? state.today ?? state.grabbed ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet controls()}
  <Scheduler.Heading
    data-testid="heading"
    bind:ref={refs.heading}
    render={renderPart === 'heading' ? custom : undefined}
    {...heading}
  />
  <Scheduler.PrevButton data-testid="prev" bind:ref={refs.prev} {...prev}>
    {prevChildren}
  </Scheduler.PrevButton>
  <Scheduler.TodayButton
    data-testid="today"
    bind:ref={refs.today}
    render={renderPart === 'today' ? custom : undefined}
    {...todayButton}
  >
    Today
  </Scheduler.TodayButton>
  <Scheduler.NextButton data-testid="next" bind:ref={refs.next} {...next} />
{/snippet}

{#snippet timeGrid(data: any)}
  <Scheduler.GridHeader data-testid="grid-header" bind:ref={refs.gridHeader}>
    <Scheduler.GridRow data-testid="header-row" bind:ref={refs.row} {...row}>
      <Scheduler.HeaderCell data-testid="header-corner" />
      {#each data.days as day (day.date)}
        <Scheduler.HeaderCell
          date={day.date}
          data-testid={`header-${day.date}`}
          bind:ref={refs.headerCell}
          render={renderPart === 'headerCell' ? custom : undefined}
          {...headerCell}
        />
      {/each}
    </Scheduler.GridRow>
    <Scheduler.GridRow data-testid="all-day-row">
      <Scheduler.RowHeader data-testid="all-day-header" bind:ref={refs.rowHeader} {...rowHeader} />
      {#each data.allDay as cell (cell.date)}
        <Scheduler.Slot date={cell.date} data-testid={`all-day-${cell.date}`} />
      {/each}
    </Scheduler.GridRow>
  </Scheduler.GridHeader>
  <Scheduler.GridBody data-testid="grid-body" bind:ref={refs.gridBody}>
    {#each data.rows as timeRow (timeRow.time)}
      <Scheduler.GridRow>
        <Scheduler.RowHeader
          time={timeRow.hourStart ? timeRow.time : undefined}
          data-testid={`row-header-${timeRow.time}`}
        />
        {#each timeRow.slots as cell, dayIndex (cell.start)}
          <Scheduler.Slot
            start={cell.start}
            data-testid={`slot-${cell.start}`}
            bind:ref={refs.slot}
            {...slot}
          >
            {#each cell.events as segment (`${segment.id}@${segment.date}`)}
              {@const event = find(segment.id)}
              <Scheduler.Event
                {event}
                {segment}
                data-testid={`event-${event.id}`}
                bind:ref={refs.event}
                render={renderPart === 'event' ? custom : undefined}
                {onAction}
                {...eventPart}
              >
                {event.title}
              </Scheduler.Event>
              <Scheduler.MoveHandle
                {event}
                {segment}
                data-testid={`move-${event.id}`}
                bind:ref={refs.move}
                {...moveHandle}
              />
              <Scheduler.ResizeHandle
                {event}
                {segment}
                edge="start"
                data-testid={`resize-start-${event.id}`}
                bind:ref={refs.resize}
                {...resizeHandle}
              />
              <Scheduler.ResizeHandle
                {event}
                {segment}
                edge="end"
                data-testid={`resize-end-${event.id}`}
              />
            {/each}
            {#if data.placeholder?.slot === cell.start}
              <Scheduler.Placeholder
                data-testid="placeholder"
                bind:ref={refs.placeholder}
                {...placeholder}
              />
            {/if}
            {#if data.now && data.now.date === data.days[dayIndex].date && timeRow === data.rows[0]}
              <Scheduler.NowIndicator
                data-testid="now"
                bind:ref={refs.now}
                {...nowIndicator}
              />
            {/if}
          </Scheduler.Slot>
        {/each}
      </Scheduler.GridRow>
    {/each}
  </Scheduler.GridBody>
{/snippet}

{#snippet monthGrid(data: any)}
  <Scheduler.GridHeader>
    <Scheduler.GridRow>
      {#each data.weekdays as weekday (weekday.index)}
        <Scheduler.HeaderCell
          weekday={weekday.index}
          data-testid={`weekday-${weekday.index}`}
        />
      {/each}
    </Scheduler.GridRow>
  </Scheduler.GridHeader>
  <Scheduler.GridBody>
    {#each data.weeks as week, weekIndex (weekIndex)}
      <Scheduler.GridRow>
        {#each week.days as day (day.date)}
          <Scheduler.Slot date={day.date} data-testid={`day-${day.date}`}>
            {#each day.events.slice(0, 1) as segment (`${segment.id}@${segment.date}`)}
              {@const event = find(segment.id)}
              <Scheduler.Event {event} {segment} data-testid={`event-${event.id}`}>
                {event.title}
              </Scheduler.Event>
            {/each}
            {#if day.events.length > 1}
              <Scheduler.MoreButton
                date={day.date}
                count={day.events.length - 1}
                data-testid={`more-${day.date}`}
                bind:ref={refs.more}
                render={renderPart === 'more' ? custom : undefined}
                {...moreButton}
              />
            {/if}
          </Scheduler.Slot>
        {/each}
      </Scheduler.GridRow>
    {/each}
  </Scheduler.GridBody>
{/snippet}

{#snippet agendaBody(data: any)}
  {#each data.days as day (day.date)}
    <Scheduler.AgendaDay
      date={day.date}
      data-testid={`agenda-day-${day.date}`}
      bind:ref={refs.agendaDay}
      {...agendaDay}
    >
      <Scheduler.AgendaHeading
        data-testid={`agenda-heading-${day.date}`}
        bind:ref={refs.agendaHeading}
        {...agendaHeading}
      />
      {#each day.events as segment (`${segment.id}@${segment.date}`)}
        {@const event = find(segment.id)}
        <Scheduler.Event {event} {segment} data-testid={`event-${event.id}`}>
          {event.title}
        </Scheduler.Event>
      {/each}
    </Scheduler.AgendaDay>
  {/each}
  <Scheduler.Empty data-testid="empty" bind:ref={refs.empty} {...empty}>No events</Scheduler.Empty>
{/snippet}

{#if variant === 'time'}
  <Scheduler.Root
    data-testid="root"
    bind:ref={refs.root}
    render={renderPart === 'root' ? custom : undefined}
    {...base}
    {events}
    {...root}
  >
    {@render controls()}
    <Scheduler.Grid
      data-testid="grid"
      bind:ref={refs.grid}
      render={renderPart === 'grid' ? custom : undefined}
      {...grid}
    >
      {#snippet children(data)}
        {@render timeGrid(data)}
      {/snippet}
    </Scheduler.Grid>
  </Scheduler.Root>
{:else if variant === 'month'}
  <Scheduler.Root
    data-testid="root"
    {...base}
    defaultView="month"
    events={[
      ...events,
      { id: 'lunch', title: 'Lunch', start: '2026-11-10T12:00', end: '2026-11-10T13:00' },
    ]}
    {...root}
  >
    {@render controls()}
    <Scheduler.Grid data-testid="grid" aria-label="Month">
      {#snippet children(data)}
        {@render monthGrid(data)}
      {/snippet}
    </Scheduler.Grid>
  </Scheduler.Root>
{:else if variant === 'agenda'}
  <Scheduler.Root data-testid="root" {...base} defaultView="agenda" {events} {...root}>
    {@render controls()}
    <Scheduler.Agenda
      data-testid="agenda"
      bind:ref={refs.agenda}
      render={renderPart === 'agenda' ? custom : undefined}
      {...agenda}
    >
      {#snippet children(data)}
        {@render agendaBody(data)}
      {/snippet}
    </Scheduler.Agenda>
  </Scheduler.Root>
{:else if variant === 'orphan'}
  <Scheduler.Heading data-testid="orphan" />
{/if}
