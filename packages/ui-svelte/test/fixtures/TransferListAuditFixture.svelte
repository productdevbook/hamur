<script lang="ts">
  import { untrack } from 'svelte'
  import { TransferList } from '../../src/transfer-list'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  let {
    variant = 'plain',
    root = {},
    source = {},
    target = {},
    label = {},
    filter = {},
    list = {},
    targetList = {},
    item = {},
    text = {},
    indicator = {},
    empty = {},
    action = {},
    items = ['alpha', 'beta', 'gamma', 'delta'],
    showEmpty = true,
    renderPart = '',
    field = {},
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = ['root', 'source', 'target', 'label', 'filter', 'list', 'item', 'text', 'indicator', 'empty', 'action']
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.side ?? state.action ?? state.dragging ?? ''}:${state.selected ?? state.empty ?? state.disabled ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet rows(prefix: string)}
  {#snippet children(value: string, index: number)}
    <TransferList.Item
      {value}
      data-testid={`${prefix}-${value}`}
      data-index={index}
      bind:ref={refs.item}
      render={renderPart === 'item' ? custom : undefined}
      {...item}
    >
      <TransferList.ItemIndicator
        data-testid={`indicator-${prefix}-${value}`}
        bind:ref={refs.indicator}
        render={renderPart === 'indicator' ? custom : undefined}
        {...indicator}
      >
        on
      </TransferList.ItemIndicator>
      <TransferList.ItemText data-testid={`text-${prefix}-${value}`} bind:ref={refs.text} {...text}>{value}</TransferList.ItemText>
    </TransferList.Item>
  {/snippet}
  <TransferList.List
    data-testid={`list-${prefix}`}
    bind:ref={refs.list}
    render={renderPart === 'list' ? custom : undefined}
    {children}
    {...prefix === 'target' ? targetList : list}
  />
{/snippet}

{#snippet body()}
  <TransferList.Source data-testid="source" bind:ref={refs.source} render={renderPart === 'source' ? custom : undefined} {...source}>
    <TransferList.Label data-testid="label-source" bind:ref={refs.label} render={renderPart === 'label' ? custom : undefined} {...label}>Available</TransferList.Label>
    <TransferList.Filter data-testid="filter-source" aria-label="Filter available" bind:ref={refs.filter} render={renderPart === 'filter' ? custom : undefined} {...filter} />
    {@render rows('source')}
    {#if showEmpty}
      <TransferList.Empty data-testid="empty-source" bind:ref={refs.empty} render={renderPart === 'empty' ? custom : undefined} {...empty}>Nothing available</TransferList.Empty>
    {/if}
  </TransferList.Source>
  <TransferList.Action action="moveToTarget" data-testid="action-moveToTarget" bind:ref={refs.action} render={renderPart === 'action' ? custom : undefined} {...action}>Add</TransferList.Action>
  <TransferList.Action action="moveAllToTarget" data-testid="action-moveAllToTarget" />
  <TransferList.Action action="moveToSource" data-testid="action-moveToSource">Remove</TransferList.Action>
  <TransferList.Action action="moveAllToSource" data-testid="action-moveAllToSource" />
  <TransferList.Action action="moveUp" data-testid="action-moveUp">Up</TransferList.Action>
  <TransferList.Action action="moveDown" data-testid="action-moveDown">Down</TransferList.Action>
  <TransferList.Target data-testid="target" bind:ref={refs.target} {...target}>
    <TransferList.Label data-testid="label-target">Chosen</TransferList.Label>
    <TransferList.Filter data-testid="filter-target" aria-label="Filter chosen" />
    {@render rows('target')}
    {#if showEmpty}
      <TransferList.Empty data-testid="empty-target">Nothing chosen</TransferList.Empty>
    {/if}
  </TransferList.Target>
{/snippet}

{#if variant === 'plain'}
  <TransferList.Root
    aria-label="Extras"
    data-testid="root"
    {items}
    bind:ref={refs.root}
    render={renderPart === 'root' ? custom : undefined}
    {...root}
  >
    {@render body()}
  </TransferList.Root>
{:else if variant === 'field'}
  <Field.Root name="extras" {...field}>
    <Field.Label data-testid="field-label">Extras</Field.Label>
    <TransferList.Root data-testid="root" {items} {...root}>{@render body()}</TransferList.Root>
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="extras">
      <TransferList.Root aria-label="Extras" data-testid="root" {items} {...root}>{@render body()}</TransferList.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
    <button type="reset" data-testid="reset">Reset</button>
  </Form>
{:else if variant === 'orphan'}
  <TransferList.Action action="moveToTarget" data-testid="orphan" />
{:else if variant === 'no-side'}
  <TransferList.Root aria-label="Extras" data-testid="root" {items}>
    <TransferList.Label data-testid="label-loose">Loose</TransferList.Label>
    <TransferList.Empty data-testid="empty-loose">Loose</TransferList.Empty>
  </TransferList.Root>
{:else if variant === 'item-outside-list'}
  <TransferList.Root aria-label="Extras" data-testid="root" {items}>
    <TransferList.Item value="alpha" data-testid="loose-item" />
  </TransferList.Root>
{/if}
