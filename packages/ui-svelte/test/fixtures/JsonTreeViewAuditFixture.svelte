<script lang="ts">
  import { untrack } from 'svelte'
  import { JsonTreeView } from '../../src/json-tree-view'

  const DATA = { name: 'Ada', age: 36, tags: ['math', 'logic'], address: { city: 'London' } }

  let {
    variant = 'plain',
    root = {},
    item = {},
    content = {},
    toggle = {},
    key = {},
    value = {},
    count = {},
    group = {},
    data = DATA,
    renderPart = '',
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = ['root', 'item', 'content', 'toggle', 'key', 'value', 'count', 'group']
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.type ?? state.expanded ?? state.empty ?? state.open ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet row(node: any)}
  <JsonTreeView.Item
    {node}
    data-testid={`item-${node.id}`}
    bind:ref={refs.item}
    render={renderPart === 'item' ? custom : undefined}
    {...item}
  >
    <JsonTreeView.ItemContent
      data-testid={`content-${node.id}`}
      bind:ref={refs.content}
      render={renderPart === 'content' ? custom : undefined}
      {...content}
    >
      <JsonTreeView.ItemToggle
        data-testid={`toggle-${node.id}`}
        bind:ref={refs.toggle}
        render={renderPart === 'toggle' ? custom : undefined}
        {...toggle}
      />
      <JsonTreeView.Key
        data-testid={`key-${node.id}`}
        bind:ref={refs.key}
        render={renderPart === 'key' ? custom : undefined}
        {...key}
      />
      <JsonTreeView.Value
        data-testid={`value-${node.id}`}
        bind:ref={refs.value}
        render={renderPart === 'value' ? custom : undefined}
        {...value}
      />
      <JsonTreeView.Count
        data-testid={`count-${node.id}`}
        bind:ref={refs.count}
        render={renderPart === 'count' ? custom : undefined}
        {...count}
      />
    </JsonTreeView.ItemContent>
    <JsonTreeView.Group
      data-testid={`group-${node.id}`}
      bind:ref={refs.group}
      render={renderPart === 'group' ? custom : undefined}
      {...group}
    />
  </JsonTreeView.Item>
{/snippet}

{#if variant === 'plain'}
  <JsonTreeView.Root
    aria-label="Person"
    data-testid="root"
    value={data}
    bind:ref={refs.root}
    render={renderPart === 'root' ? custom : undefined}
    {...root}
  >
    {#snippet children(node)}
      {@render row(node)}
    {/snippet}
  </JsonTreeView.Root>
{:else if variant === 'unnamed'}
  <JsonTreeView.Root data-testid="root" value={data} {...root}>
    {#snippet children(node)}
      {@render row(node)}
    {/snippet}
  </JsonTreeView.Root>
{:else if variant === 'orphan'}
  <JsonTreeView.ItemToggle data-testid="orphan" />
{:else if variant === 'no-node'}
  <JsonTreeView.Root aria-label="Person" data-testid="root" value={data}>
    {#snippet children()}
      <JsonTreeView.Item node={undefined as any} data-testid="no-node" />
    {/snippet}
  </JsonTreeView.Root>
{/if}
