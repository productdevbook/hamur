<script lang="ts">
  import { untrack } from 'svelte'
  import { Calendar } from '../../src/calendar'
  import { RangeCalendar } from '../../src/range-calendar'
  import { MonthCalendar } from '../../src/month-calendar'
  import { MonthRangeCalendar } from '../../src/month-range-calendar'
  import { YearCalendar } from '../../src/year-calendar'
  import { YearRangeCalendar } from '../../src/year-range-calendar'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'
  import { DirectionProvider } from '../../src/direction-provider'

  let {
    kind = 'calendar',
    variant = 'plain',
    root = {},
    parts = {},
    field = {},
    named = true,
    direction = undefined,
    renderPart = '',
    controlled = false,
    keep = false,
    children: custom = false,
    value: valueProp = null,
    onValueChange,
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()

  const namespaces: Record<string, any> = {
    calendar: Calendar,
    range: RangeCalendar,
    month: MonthCalendar,
    'month-range': MonthRangeCalendar,
    year: YearCalendar,
    'year-range': YearRangeCalendar,
  }
  // svelte-ignore state_referenced_locally
  const P = namespaces[kind]
  const names = [
    'root',
    'prev',
    'next',
    'heading',
    'viewTrigger',
    'grid',
    'monthGrid',
    'yearGrid',
    'headerCell',
    'cell',
    'day',
    'month',
    'year',
  ]
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
  // svelte-ignore state_referenced_locally
  let value = $state<any>(valueProp)
  function handleChange(next: any, details: any) {
    onValueChange?.(next, details)
    if (!keep) value = next
  }
  const label = $derived(named ? { 'aria-label': 'Audit' } : {})
  const part = (name: string, extra: Record<string, unknown> = {}) => ({
    ...(parts[name] ?? {}),
    ...extra,
  })
</script>

{#snippet customRoot(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.view}-${state.empty}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet customCell(props: Record<string, any>, state: any)}
  <td data-rendered={`${state.selected}-${state.disabled}`} {...props}>{@render props.children?.()}</td>
{/snippet}

{#snippet customDay(props: Record<string, any>, state: any)}
  <b data-rendered={`${state.selected}-${state.today}`} {...props}>{@render props.children?.()}</b>
{/snippet}

{#snippet customPrev(props: Record<string, any>, state: any)}
  <a href="#prev" data-rendered={`${state.disabled}`} {...props}>{@render props.children?.()}</a>
{/snippet}

{#snippet customHeading(props: Record<string, any>)}
  <h3 data-rendered="heading" {...props}>{@render props.children?.()}</h3>
{/snippet}

{#snippet dayCell(date: string, first: boolean)}
  {#if first}
    <P.Cell
      {date}
      data-testid="cell"
      bind:ref={refs.cell}
      {...part('cell', { render: renderPart === 'cell' ? customCell : undefined })}
    >
      <P.Day
        data-testid="day"
        bind:ref={refs.day}
        {...part('day', { render: renderPart === 'day' ? customDay : undefined })}
      />
    </P.Cell>
  {:else}
    <P.Cell {date}><P.Day /></P.Cell>
  {/if}
{/snippet}

{#snippet days(offset: number)}
  <P.Grid
    {offset}
    data-testid={offset === 0 ? 'grid' : `grid-${offset}`}
    bind:ref={refs.grid}
    {...parts.grid ?? {}}
  >
    {#snippet children(grid: any)}
      {#if custom}<span data-testid="grid-data">{grid.month}|{grid.label}|{grid.weeks.length}|{grid.weekdays.length}</span>{/if}
      <P.GridHeader>
        <P.GridRow>
          {#each grid.weekdays as weekday, index (weekday.index)}
            {#if index === 0}
              <P.HeaderCell
                weekday={weekday.index}
                data-testid="header-cell"
                bind:ref={refs.headerCell}
                {...parts.headerCell ?? {}}
              />
            {:else}
              <P.HeaderCell weekday={weekday.index} />
            {/if}
          {/each}
        </P.GridRow>
      </P.GridHeader>
      <P.GridBody>
        {#each grid.weeks as week, weekIndex (weekIndex)}
          <P.GridRow>
            {#each week as day, dayIndex (day.date)}
              {@render dayCell(day.date, offset === 0 && weekIndex === 1 && dayIndex === 0)}
            {/each}
          </P.GridRow>
        {/each}
      </P.GridBody>
    {/snippet}
  </P.Grid>
{/snippet}

{#snippet months(offset: number)}
  <P.MonthGrid
    {offset}
    data-testid={offset === 0 ? 'month-grid' : `month-grid-${offset}`}
    bind:ref={refs.monthGrid}
    {...parts.monthGrid ?? {}}
  >
    {#snippet children(grid: any)}
      {#if custom}<span data-testid="month-grid-data">{grid.year}|{grid.label}|{grid.rows.length}</span>{/if}
      <P.GridBody>
        {#each grid.rows as row, rowIndex (rowIndex)}
          <P.GridRow>
            {#each row as entry, index (entry.month)}
              {#if rowIndex === 0 && index === 0}
                <P.Cell
                  month={entry.month}
                  data-testid="cell"
                  bind:ref={refs.cell}
                  {...part('cell', { render: renderPart === 'cell' ? customCell : undefined })}
                >
                  <P.Month data-testid="month" bind:ref={refs.month} {...parts.month ?? {}} />
                </P.Cell>
              {:else}
                <P.Cell month={entry.month}><P.Month /></P.Cell>
              {/if}
            {/each}
          </P.GridRow>
        {/each}
      </P.GridBody>
    {/snippet}
  </P.MonthGrid>
{/snippet}

{#snippet years(offset: number)}
  <P.YearGrid
    {offset}
    data-testid={offset === 0 ? 'year-grid' : `year-grid-${offset}`}
    bind:ref={refs.yearGrid}
    {...parts.yearGrid ?? {}}
  >
    {#snippet children(grid: any)}
      {#if custom}<span data-testid="year-grid-data">{grid.first}|{grid.last}|{grid.label}|{grid.rows.length}</span>{/if}
      <P.GridBody>
        {#each grid.rows as row, rowIndex (rowIndex)}
          <P.GridRow>
            {#each row as entry, index (entry.year)}
              {#if rowIndex === 0 && index === 0}
                <P.Cell
                  year={entry.year}
                  data-testid="cell"
                  bind:ref={refs.cell}
                  {...part('cell', { render: renderPart === 'cell' ? customCell : undefined })}
                >
                  <P.Year data-testid="year" bind:ref={refs.year} {...parts.year ?? {}} />
                </P.Cell>
              {:else}
                <P.Cell year={entry.year}><P.Year /></P.Cell>
              {/if}
            {/each}
          </P.GridRow>
        {/each}
      </P.GridBody>
    {/snippet}
  </P.YearGrid>
{/snippet}

{#snippet body(offsets: number[] = [0])}
  <P.PrevButton
    data-testid="prev"
    bind:ref={refs.prev}
    {...part('prev', { render: renderPart === 'prev' ? customPrev : undefined })}
  />
  {#each offsets as offset (offset)}
    <P.Heading
      {offset}
      data-testid={offset === 0 ? 'heading' : `heading-${offset}`}
      bind:ref={refs.heading}
      {...part('heading', { render: renderPart === 'heading' ? customHeading : undefined })}
    />
  {/each}
  <P.NextButton data-testid="next" bind:ref={refs.next} {...parts.next ?? {}} />
  {#if P.ViewTrigger}
    <P.ViewTrigger data-testid="view-trigger" bind:ref={refs.viewTrigger} {...parts.viewTrigger ?? {}} />
  {/if}
  {#each offsets as offset (offset)}
    {#if P.Grid}{@render days(offset)}{/if}
    {#if P.MonthGrid}{@render months(offset)}{/if}
    {#if P.YearGrid}{@render years(offset)}{/if}
  {/each}
{/snippet}

{#snippet calendarRoot()}
  <P.Root
    data-testid="root"
    today="2026-11-07"
    locale="en-US"
    {...label}
    bind:ref={refs.root}
    {...renderPart === 'root' ? { render: customRoot } : {}}
    {...root}
    {...controlled ? { value } : {}}
    onValueChange={controlled ? handleChange : onValueChange}
  >
    {@render body(root.visibleMonths > 1 ? [0, 1] : root.visibleYears > 1 ? [0, 1] : [0])}
  </P.Root>
{/snippet}

{#if variant === 'plain'}
  {#if direction}
    <DirectionProvider {direction}>{@render calendarRoot()}</DirectionProvider>
  {:else}
    {@render calendarRoot()}
  {/if}
{:else if variant === 'field'}
  <Field.Root name="d" {...field}>
    <Field.Label data-testid="label">Audit</Field.Label>
    <P.Root data-testid="root" today="2026-11-07" bind:ref={refs.root} {...root} {onValueChange}>
      {@render body()}
    </P.Root>
    <Field.Description data-testid="description">Pick it</Field.Description>
    <Field.Error data-testid="error" match="valueMissing" />
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="d">
      <P.Root data-testid="root" aria-label="Audit" today="2026-11-07" {...root} {onValueChange}>
        {@render body()}
      </P.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
    <button type="reset" data-testid="reset">Reset</button>
  </Form>
{:else if variant === 'orphan'}
  {#if parts.orphan === 'prev'}<P.PrevButton />{/if}
  {#if parts.orphan === 'heading'}<P.Heading />{/if}
  {#if parts.orphan === 'grid'}<P.GridBody />{/if}
  {#if parts.orphan === 'header-cell'}<P.HeaderCell weekday={0} />{/if}
  {#if parts.orphan === 'cell'}<P.Cell date="2026-11-07" />{/if}
  {#if parts.orphan === 'year'}<P.Year />{/if}
{:else if variant === 'bare-cell'}
  <P.Root aria-label="Audit" today="2026-11-07">
    {#if parts.bare === 'cell'}<P.Cell date="2026-11-07" />{/if}
    {#if parts.bare === 'day'}<P.Day />{/if}
  </P.Root>
{:else if variant === 'foreign'}
  <P.Root aria-label="Audit" today="2026-11-07" {...root}>
    <Calendar.ViewTrigger data-testid="foreign-trigger" />
    <Calendar.MonthGrid data-testid="foreign-grid" />
  </P.Root>
{:else if variant === 'cell-unit'}
  <P.Root aria-label="Audit" today="2026-11-07" {...root}>
    {@render body()}
  </P.Root>
{/if}
<span data-testid="value">{value == null ? '' : typeof value === 'string' ? value : Array.isArray(value) ? value.join(',') : `${value.start}/${value.end}`}</span>
