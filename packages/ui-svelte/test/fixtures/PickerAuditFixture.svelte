<script lang="ts">
  import { untrack } from 'svelte'
  import { Calendar } from '../../src/calendar'
  import { DatePicker } from '../../src/date-picker'
  import { DateRangePicker } from '../../src/date-range-picker'
  import { MonthPicker } from '../../src/month-picker'
  import { MonthRangePicker } from '../../src/month-range-picker'
  import { YearPicker } from '../../src/year-picker'
  import { YearRangePicker } from '../../src/year-range-picker'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'
  import PickerDays from './PickerDays.svelte'

  let {
    kind = 'date',
    variant = 'plain',
    root = {},
    parts = {},
    controlled = false,
    keep = false,
    renderPart = '',
    value: valueProp = null,
    preset = null,
    onValueChange,
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()

  const namespaces: Record<string, any> = {
    date: DatePicker,
    'date-range': DateRangePicker,
    month: MonthPicker,
    'month-range': MonthRangePicker,
    year: YearPicker,
    'year-range': YearRangePicker,
  }
  // svelte-ignore state_referenced_locally
  const P = namespaces[kind]
  // svelte-ignore state_referenced_locally
  const range = kind.endsWith('range')
  // svelte-ignore state_referenced_locally
  const unit = kind.startsWith('month') ? 'month' : kind.startsWith('year') ? 'year' : 'day'
  const names = ['control', 'input', 'trigger', 'positioner', 'popup', 'calendar', 'close', 'preset', 'clear', 'separator']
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

{#snippet customPreset(props: Record<string, any>, state: any)}
  <a href="#preset" data-rendered={`${state.selected}-${state.disabled}`} {...props}>{@render props.children?.()}</a>
{/snippet}

{#snippet customPopup(props: Record<string, any>)}
  <section data-rendered="popup" {...props}>{@render props.children?.()}</section>
{/snippet}

{#snippet grid()}
  {#if unit === 'day'}
    <PickerDays />
  {:else if unit === 'month'}
    <Calendar.MonthGrid>
      {#snippet children(grid: any)}
        <Calendar.GridBody>
          {#each grid.rows as row, rowIndex (rowIndex)}
            <Calendar.GridRow>
              {#each row as entry (entry.month)}
                <Calendar.Cell month={entry.month}><Calendar.Month /></Calendar.Cell>
              {/each}
            </Calendar.GridRow>
          {/each}
        </Calendar.GridBody>
      {/snippet}
    </Calendar.MonthGrid>
  {:else}
    <Calendar.YearGrid>
      {#snippet children(grid: any)}
        <Calendar.GridBody>
          {#each grid.rows as row, rowIndex (rowIndex)}
            <Calendar.GridRow>
              {#each row as entry (entry.year)}
                <Calendar.Cell year={entry.year}><Calendar.Year /></Calendar.Cell>
              {/each}
            </Calendar.GridRow>
          {/each}
        </Calendar.GridBody>
      {/snippet}
    </Calendar.YearGrid>
  {/if}
{/snippet}

{#snippet body()}
  <P.Control
    data-testid="control"
    aria-label="Audit"
    bind:ref={refs.control}
    {...part('control')}
  >
    {#if range}
      <P.Input type="start" data-testid="start" bind:ref={refs.input} {...part('input')} />
      <P.Separator data-testid="separator" bind:ref={refs.separator} {...part('separator')}>–</P.Separator>
      <P.Input type="end" data-testid="end" />
      <P.Clear data-testid="clear" bind:ref={refs.clear} {...part('clear')} />
    {:else}
      <P.Input data-testid="input" bind:ref={refs.input} {...part('input')} />
      <P.Clear data-testid="clear" bind:ref={refs.clear} {...part('clear')} />
    {/if}
    <P.Trigger data-testid="trigger" bind:ref={refs.trigger} {...part('trigger')}>Open</P.Trigger>
  </P.Control>
  {#if preset}
    <P.Preset
      value={preset}
      data-testid="preset"
      bind:ref={refs.preset}
      {...part('preset', { render: renderPart === 'preset' ? customPreset : undefined })}
    >
      Preset
    </P.Preset>
  {/if}
  <P.Portal>
    <P.Positioner data-testid="positioner" bind:ref={refs.positioner} {...part('positioner')}>
      <P.Popup
        data-testid="popup"
        bind:ref={refs.popup}
        {...part('popup', { render: renderPart === 'popup' ? customPopup : undefined })}
      >
        <P.Calendar data-testid="calendar" bind:ref={refs.calendar} {...part('calendar')}>
          <Calendar.PrevButton data-testid="prev" />
          <Calendar.Heading data-testid="heading" />
          <Calendar.NextButton data-testid="next" />
          {@render grid()}
        </P.Calendar>
        <P.Close data-testid="close" bind:ref={refs.close} {...part('close')}>Close</P.Close>
      </P.Popup>
    </P.Positioner>
  </P.Portal>
{/snippet}

{#if variant === 'field'}
  <Field.Root name="d">
    <Field.Label data-testid="label">Date</Field.Label>
    <P.Root today="2026-11-07" locale="en-US" {...root}>
      {@render body()}
    </P.Root>
    <Field.Description data-testid="description">Pick it</Field.Description>
    <Field.Error data-testid="error" match="valueMissing" />
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="d">
      <P.Root today="2026-11-07" locale="en-US" {...root}>
        {@render body()}
      </P.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
    <button type="reset" data-testid="reset">Reset</button>
  </Form>
{:else if variant === 'orphan'}
  {#if parts.orphan === 'trigger'}<P.Trigger />{/if}
  {#if parts.orphan === 'popup'}<P.Popup />{/if}
  {#if parts.orphan === 'calendar'}<P.Calendar />{/if}
  {#if parts.orphan === 'preset'}<P.Preset value="2026-11-07" />{/if}
  {#if parts.orphan === 'control'}<P.Control />{/if}
{:else}
  <P.Root
    today="2026-11-07"
    locale="en-US"
    {...root}
    {...controlled ? { value } : {}}
    onValueChange={controlled ? handleChange : onValueChange}
  >
    {@render body()}
  </P.Root>
{/if}
<span data-testid="value">{value == null ? '' : typeof value === 'string' ? value : `${value.start}/${value.end}`}</span>
