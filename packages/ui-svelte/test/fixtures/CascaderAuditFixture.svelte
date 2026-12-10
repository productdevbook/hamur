<script lang="ts">
  import { untrack } from 'svelte'
  import { Cascader } from '../../src/cascader'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  const LABELS: Record<string, string> = {
    europe: 'Europe',
    germany: 'Germany',
    berlin: 'Berlin',
    munich: 'Munich',
    france: 'France',
    paris: 'Paris',
    asia: 'Asia',
    tokyo: 'Tokyo',
  }
  const CHILDREN: Record<string, string[]> = {
    europe: ['germany', 'france'],
    germany: ['berlin', 'munich'],
    france: ['paris'],
    asia: ['tokyo'],
  }

  let {
    variant = 'plain',
    root = {},
    label = {},
    trigger = {},
    valuePart = {},
    icon = {},
    clear = {},
    popup = {},
    input = {},
    columns = {},
    column = {},
    item = {},
    itemText = {},
    itemIndicator = {},
    itemIcon = {},
    empty = {},
    status = {},
    showInput = false,
    showClear = false,
    showEmpty = true,
    showLabel = false,
    renderPart = '',
    valueSnippet = false,
    field = {},
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = [
    'label',
    'trigger',
    'value',
    'icon',
    'clear',
    'popup',
    'input',
    'columns',
    'column',
    'item',
    'text',
    'indicator',
    'itemIcon',
    'empty',
    'status',
  ]
  let refs = $state<Record<string, any>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
  const base = {
    name: 'city',
    items: ['europe', 'asia'],
    getItemChildren: (value: string) => CHILDREN[value],
    itemToStringLabel: (value: string) => LABELS[value],
  }
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.expanded ?? state.placeholder ?? state.level ?? state.open ?? state.empty ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet shown(value: any, paths: any[][])}
  <b data-shown="">{JSON.stringify(value)}|{JSON.stringify(paths)}</b>
{/snippet}

{#snippet columnsBody(list: any[])}
  {#each list as entry (entry.level)}
    <Cascader.Column
      column={entry}
      data-testid={`column-${entry.level}`}
      bind:ref={refs.column}
      render={renderPart === 'column' ? custom : undefined}
      {...column}
    >
      {#snippet children(items: readonly any[])}
        {#each items as value (value)}
          <Cascader.Item
            {value}
            data-testid={`item-${value}`}
            bind:ref={refs.item}
            render={renderPart === 'item' ? custom : undefined}
            {...item}
          >
            <Cascader.ItemText data-testid={`text-${value}`} bind:ref={refs.text} {...itemText} />
            <Cascader.ItemIndicator
              data-testid={`indicator-${value}`}
              bind:ref={refs.indicator}
              {...itemIndicator}
            >
              ok
            </Cascader.ItemIndicator>
            <Cascader.ItemIcon
              data-testid={`icon-${value}`}
              bind:ref={refs.itemIcon}
              {...itemIcon}
            />
          </Cascader.Item>
        {/each}
      {/snippet}
    </Cascader.Column>
  {/each}
{/snippet}

{#snippet body()}
  {#if showLabel}
    <Cascader.Label data-testid="label" bind:ref={refs.label} {...label}>Location</Cascader.Label>
  {/if}
  <Cascader.Trigger
    aria-label="City"
    data-testid="trigger"
    bind:ref={refs.trigger}
    render={renderPart === 'trigger' ? custom : undefined}
    {...trigger}
  >
    <Cascader.Value
      data-testid="value"
      placeholder="Pick a city"
      bind:ref={refs.value}
      render={renderPart === 'value' ? custom : undefined}
      children={valueSnippet ? shown : undefined}
      {...valuePart}
    />
    <Cascader.Icon data-testid="icon" bind:ref={refs.icon} {...icon} />
  </Cascader.Trigger>
  {#if showClear}
    <Cascader.Clear data-testid="clear" bind:ref={refs.clear} {...clear} />
  {/if}
  <Cascader.Portal>
    <Cascader.Positioner>
      <Cascader.Popup
        data-testid="popup"
        bind:ref={refs.popup}
        render={renderPart === 'popup' ? custom : undefined}
        {...popup}
      >
        {#if showInput}
          <Cascader.Input
            aria-label="Search"
            data-testid="input"
            bind:ref={refs.input}
            {...input}
          />
        {/if}
        <Cascader.Columns
          aria-label="Places"
          data-testid="columns"
          bind:ref={refs.columns}
          render={renderPart === 'columns' ? custom : undefined}
          children={columnsBody}
          {...columns}
        />
        {#if showEmpty}
          <Cascader.Empty data-testid="empty" bind:ref={refs.empty} {...empty}>
            No places
          </Cascader.Empty>
        {/if}
        <Cascader.Status data-testid="status" bind:ref={refs.status} {...status} />
      </Cascader.Popup>
    </Cascader.Positioner>
  </Cascader.Portal>
{/snippet}

{#if variant === 'plain'}
  <Cascader.Root {...base} {...root}>{@render body()}</Cascader.Root>
{:else if variant === 'inline'}
  <Cascader.Root {...base} {...root}>
    {#if showInput}
      <Cascader.Input aria-label="Search" data-testid="input" {...input} />
    {/if}
    <Cascader.Columns
      aria-label="Places"
      data-testid="columns"
      children={columnsBody}
      {...columns}
    />
    <Cascader.Empty data-testid="empty">No places</Cascader.Empty>
  </Cascader.Root>
{:else if variant === 'inline-unnamed'}
  <Cascader.Root {...base} {...root}>
    <Cascader.Columns data-testid="columns" children={columnsBody} />
  </Cascader.Root>
{:else if variant === 'inline-labelled'}
  <Cascader.Root {...base} {...root}>
    <Cascader.Label data-testid="label">Location</Cascader.Label>
    <Cascader.Columns data-testid="columns" children={columnsBody} />
  </Cascader.Root>
{:else if variant === 'field'}
  <Field.Root name="city" {...field}>
    <Field.Label data-testid="label">Location</Field.Label>
    <Cascader.Root {...base} name={undefined} {...root}>
      <Cascader.Trigger data-testid="trigger">
        <Cascader.Value data-testid="value" placeholder="Pick a city" />
      </Cascader.Trigger>
      <Cascader.Portal>
        <Cascader.Positioner>
          <Cascader.Popup>
            <Cascader.Columns data-testid="columns" children={columnsBody} />
          </Cascader.Popup>
        </Cascader.Positioner>
      </Cascader.Portal>
    </Cascader.Root>
    <Field.Description data-testid="description">Pick a city</Field.Description>
  </Field.Root>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="city">
      <Cascader.Root {...base} name={undefined} {...root}>{@render body()}</Cascader.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
  </Form>
{:else if variant === 'orphan'}
  <Cascader.Label data-testid="orphan" />
  <Cascader.Trigger data-testid="orphan" />
  <Cascader.Value data-testid="orphan" />
  <Cascader.Icon data-testid="orphan" />
  <Cascader.Clear data-testid="orphan" />
  <Cascader.Popup data-testid="orphan" />
  <Cascader.Input data-testid="orphan" />
  <Cascader.Columns data-testid="orphan" />
  <Cascader.Column column={{ level: 1, items: [], results: false, loading: false } as any} data-testid="orphan" />
  <Cascader.Item value="x" data-testid="orphan" />
  <Cascader.ItemText data-testid="orphan" />
  <Cascader.ItemIndicator data-testid="orphan" />
  <Cascader.ItemIcon data-testid="orphan" />
  <Cascader.Empty data-testid="orphan" />
  <Cascader.Status data-testid="orphan" />
  <p data-testid="after">after</p>
{/if}
