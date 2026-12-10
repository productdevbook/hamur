<script lang="ts">
  import { untrack } from 'svelte'
  import { WeekCalendar } from '../../src/week-calendar'
  import { WeekPicker } from '../../src/week-picker'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'
  import WeekDays from './WeekDays.svelte'

  let {
    kind = 'calendar',
    variant = 'plain',
    root = {},
    parts = {},
    controlled = false,
    keep = false,
    renderPart = '',
    value: valueProp = null,
    onValueChange,
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()

  const names = ['root', 'prev', 'next', 'heading', 'grid', 'row', 'cell', 'day', 'weekNumber', 'trigger', 'value', 'popup', 'calendar', 'close']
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
  const part = (name: string, extra: Record<string, unknown> = {}) => ({
    ...(parts[name] ?? {}),
    ...extra,
  })
</script>

{#snippet customRow(props: Record<string, any>, state: any)}
  <tr data-rendered={`${state.selected}-${state.current}`} {...props}>{@render props.children?.()}</tr>
{/snippet}

{#snippet customValue(props: Record<string, any>, state: any)}
  <em data-rendered={`${state.placeholder}`} {...props}>{@render props.children?.()}</em>
{/snippet}

{#snippet calendarBody()}
  <WeekCalendar.PrevButton data-testid="prev" bind:ref={refs.prev} {...part('prev')} />
  <WeekCalendar.Heading data-testid="heading" bind:ref={refs.heading} {...part('heading')} />
  <WeekCalendar.NextButton data-testid="next" />
  <WeekDays />
{/snippet}

{#if kind === 'picker'}
  {#snippet picker()}
    <WeekPicker.Trigger data-testid="trigger" bind:ref={refs.trigger} {...part('trigger')}>
      <WeekPicker.Value
        data-testid="value-text"
        placeholder="Pick a week"
        bind:ref={refs.value}
        {...part('value', { render: renderPart === 'value' ? customValue : undefined })}
      />
    </WeekPicker.Trigger>
    <WeekPicker.Portal>
      <WeekPicker.Positioner data-testid="positioner">
        <WeekPicker.Popup data-testid="popup" bind:ref={refs.popup} {...part('popup')}>
          <WeekPicker.Calendar data-testid="calendar" bind:ref={refs.calendar} {...part('calendar')}>
            {@render calendarBody()}
          </WeekPicker.Calendar>
          <WeekPicker.Close data-testid="close" bind:ref={refs.close} {...part('close')}>Close</WeekPicker.Close>
        </WeekPicker.Popup>
      </WeekPicker.Positioner>
    </WeekPicker.Portal>
  {/snippet}
  {#if variant === 'field'}
    <Field.Root name="d">
      <Field.Label data-testid="label">Week</Field.Label>
      <WeekPicker.Root today="2026-11-07" locale="en-US" {...root}>{@render picker()}</WeekPicker.Root>
      <Field.Description data-testid="description">Pick it</Field.Description>
    </Field.Root>
    <button type="button" data-testid="outside">Outside</button>
  {:else if variant === 'form'}
    <Form {onFormSubmit}>
      <Field.Root name="d">
        <WeekPicker.Root today="2026-11-07" locale="en-US" {...root}>{@render picker()}</WeekPicker.Root>
      </Field.Root>
      <button type="submit" data-testid="submit">Send</button>
      <button type="reset" data-testid="reset">Reset</button>
    </Form>
  {:else if variant === 'orphan'}
    {#if parts.orphan === 'trigger'}<WeekPicker.Trigger />{/if}
    {#if parts.orphan === 'value'}<WeekPicker.Value />{/if}
  {:else}
    <WeekPicker.Root
      today="2026-11-07"
      locale="en-US"
      {...root}
      {...controlled ? { value } : {}}
      onValueChange={controlled ? handleChange : onValueChange}
    >
      {@render picker()}
    </WeekPicker.Root>
  {/if}
{:else if variant === 'field'}
  <Field.Root name="d">
    <Field.Label data-testid="label">Week</Field.Label>
    <WeekCalendar.Root data-testid="root" today="2026-11-07" locale="en-US" {...root}>{@render calendarBody()}</WeekCalendar.Root>
    <Field.Description data-testid="description">Pick it</Field.Description>
    <Field.Error data-testid="error" match="valueMissing" />
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="d">
      <WeekCalendar.Root data-testid="root" aria-label="Audit" today="2026-11-07" locale="en-US" {...root}>{@render calendarBody()}</WeekCalendar.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
    <button type="reset" data-testid="reset">Reset</button>
  </Form>
{:else if variant === 'orphan'}
  {#if parts.orphan === 'prev'}<WeekCalendar.PrevButton />{/if}
  {#if parts.orphan === 'row'}<WeekCalendar.Row value="2026-11-01" />{/if}
  {#if parts.orphan === 'day'}<WeekCalendar.Root aria-label="Audit"><WeekCalendar.Day /></WeekCalendar.Root>{/if}
{:else}
  <WeekCalendar.Root
    data-testid="root"
    aria-label="Audit"
    today="2026-11-07"
    locale="en-US"
    bind:ref={refs.root}
    {...root}
    {...controlled ? { value } : {}}
    onValueChange={controlled ? handleChange : onValueChange}
  >
    <WeekCalendar.PrevButton data-testid="prev" bind:ref={refs.prev} {...part('prev')} />
    <WeekCalendar.Heading data-testid="heading" bind:ref={refs.heading} {...part('heading')} />
    <WeekCalendar.NextButton data-testid="next" />
    <WeekCalendar.Grid data-testid="grid" bind:ref={refs.grid} {...part('grid')}>
      {#snippet children(grid)}
        <WeekCalendar.GridHeader>
          <WeekCalendar.GridRow>
            <WeekCalendar.WeekNumberHeaderCell data-testid="week-number-header">Wk</WeekCalendar.WeekNumberHeaderCell>
            {#each grid.weekdays as weekday (weekday.index)}
              <WeekCalendar.HeaderCell weekday={weekday.index} />
            {/each}
          </WeekCalendar.GridRow>
        </WeekCalendar.GridHeader>
        <WeekCalendar.GridBody>
          {#each grid.weeks as entry, index (entry.week.start)}
            {#if index === 1}
              <WeekCalendar.Row
                value={entry.week.start}
                data-testid="row"
                bind:ref={refs.row}
                {...part('row', { render: renderPart === 'row' ? customRow : undefined })}
              >
                <WeekCalendar.WeekNumber data-testid="week-number" bind:ref={refs.weekNumber} {...part('weekNumber')} />
                {#each entry.days as day, dayIndex (day.date)}
                  {#if dayIndex === 0}
                    <WeekCalendar.Cell date={day.date} data-testid="cell" bind:ref={refs.cell} {...part('cell')}>
                      <WeekCalendar.Day data-testid="day" bind:ref={refs.day} {...part('day')} />
                    </WeekCalendar.Cell>
                  {:else}
                    <WeekCalendar.Cell date={day.date}><WeekCalendar.Day /></WeekCalendar.Cell>
                  {/if}
                {/each}
              </WeekCalendar.Row>
            {:else}
              <WeekCalendar.Row value={entry.week.start}>
                <WeekCalendar.WeekNumber />
                {#each entry.days as day (day.date)}
                  <WeekCalendar.Cell date={day.date}><WeekCalendar.Day /></WeekCalendar.Cell>
                {/each}
              </WeekCalendar.Row>
            {/if}
          {/each}
        </WeekCalendar.GridBody>
      {/snippet}
    </WeekCalendar.Grid>
  </WeekCalendar.Root>
{/if}
<span data-testid="value">{value ?? ''}</span>
