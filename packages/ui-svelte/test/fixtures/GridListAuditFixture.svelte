<script lang="ts">
  import { untrack } from 'svelte'
  import { GridList } from '../../src/grid-list'
  import { Field } from '../../src/field'

  let {
    variant = 'plain',
    root = {},
    item = {},
    content = {},
    text = {},
    description = {},
    indicator = {},
    handle = {},
    group = {},
    label = {},
    empty = {},
    items = ['alpha', 'beta', 'gamma'],
    withDescription = true,
    withIndicator = true,
    withHandle = false,
    grouped = false,
    showEmpty = true,
    indexed = false,
    renderPart = '',
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = [
    'root',
    'item',
    'content',
    'text',
    'description',
    'indicator',
    'handle',
    'group',
    'label',
    'empty',
  ]
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.selected ?? state.empty ?? state.layout ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet row(value: string, index: number)}
  <GridList.Item
    {value}
    index={indexed ? index : undefined}
    data-testid={`item-${value}`}
    bind:ref={refs.item}
    render={renderPart === 'item' ? custom : undefined}
    {...item}
  >
    <GridList.ItemContent
      data-testid={`content-${value}`}
      bind:ref={refs.content}
      render={renderPart === 'content' ? custom : undefined}
      {...content}
    >
      <GridList.ItemText data-testid={`text-${value}`} bind:ref={refs.text} {...text}>{value}</GridList.ItemText>
      {#if withDescription}
        <GridList.ItemDescription data-testid={`description-${value}`} bind:ref={refs.description} {...description}>
          About {value}
        </GridList.ItemDescription>
      {/if}
      {#if withIndicator}
        <GridList.ItemIndicator
          data-testid={`indicator-${value}`}
          bind:ref={refs.indicator}
          render={renderPart === 'indicator' ? custom : undefined}
          {...indicator}
        >
          on
        </GridList.ItemIndicator>
      {/if}
      {#if withHandle}
        <GridList.ItemHandle data-testid={`handle-${value}`} bind:ref={refs.handle} {...handle}>
          ::
        </GridList.ItemHandle>
      {/if}
    </GridList.ItemContent>
  </GridList.Item>
{/snippet}

{#snippet body()}
  {#if grouped}
    <GridList.Group data-testid="group" bind:ref={refs.group} {...group}>
      <GridList.GroupLabel data-testid="label" bind:ref={refs.label} {...label}>Letters</GridList.GroupLabel>
      {#each items as value, index (value)}
        {@render row(value, index)}
      {/each}
    </GridList.Group>
  {:else}
    {#each items as value, index (value)}
      {@render row(value, index)}
    {/each}
  {/if}
  {#if showEmpty}
    <GridList.Empty data-testid="empty" bind:ref={refs.empty} {...empty}>Nothing here</GridList.Empty>
  {/if}
{/snippet}

{#if variant === 'plain'}
  <GridList.Root
    aria-label="Letters"
    data-testid="root"
    bind:ref={refs.root}
    render={renderPart === 'root' ? custom : undefined}
    {...root}
  >
    {@render body()}
  </GridList.Root>
{:else if variant === 'unnamed'}
  <GridList.Root data-testid="root" {...root}>{@render body()}</GridList.Root>
{:else if variant === 'field'}
  <Field.Root>
    <GridList.Root aria-label="Letters" data-testid="root" {...root}>{@render body()}</GridList.Root>
  </Field.Root>
{:else if variant === 'orphan'}
  <GridList.Item value="x" data-testid="orphan" />
{:else if variant === 'text-outside'}
  <GridList.Root aria-label="Letters" data-testid="root">
    <GridList.ItemText data-testid="outside">Text</GridList.ItemText>
  </GridList.Root>
{/if}
