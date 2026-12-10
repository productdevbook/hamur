<script lang="ts">
  import { untrack } from 'svelte'
  import { OverflowList } from '../../src/overflow-list'

  let {
    root = {},
    item = {},
    indicator = {},
    values = ['a', 'b', 'c', 'd'],
    pinned = [] as string[],
    renderItem = false,
    renderRoot = false,
    attachItem = undefined as ((node: HTMLElement) => void) | undefined,
    indicatorSnippet = false,
    hiddenItems = false,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  let rootRef = $state<HTMLElement | null>(null)
  let itemRef = $state<HTMLElement | null>(null)
  let indicatorRef = $state<HTMLElement | null>(null)
  $effect(() => {
    const refs = { root: rootRef, item: itemRef, indicator: indicatorRef }
    untrack(() => record('refs', refs))
  })
</script>

{#snippet itemRendered(props: Record<string, any>, state: any)}
  <span data-rendered-hidden={String(state.hidden)} data-rendered-pinned={String(state.pinned)} {...props}>{@render props.children?.()}</span>
{/snippet}

{#snippet rootRendered(props: Record<string, any>, state: any)}
  <section data-rendered-count={String(state.hiddenCount)} data-rendered-orientation={state.orientation} {...props}>
    {@render props.children?.()}
  </section>
{/snippet}

{#snippet counted(state: any)}
  <button type="button" data-testid="more" aria-label={state.label}>+{state.hiddenCount}</button>
{/snippet}

{#snippet itemBody(value: string)}{value}{/snippet}

{#snippet body()}
  {#each values as value, index (value)}
    {#if renderItem && index === 0}
      <OverflowList.Item
        bind:ref={itemRef}
        {value}
        pinned={pinned.includes(value)}
        data-testid={`item-${value}`}
        render={itemRendered}
        {...item}>{@render itemBody(value)}</OverflowList.Item
      >
    {:else if attachItem && index === 0}
      <OverflowList.Item
        {value}
        pinned={pinned.includes(value)}
        data-testid={`item-${value}`}
        {@attach attachItem}
        {...item}>{@render itemBody(value)}</OverflowList.Item
      >
    {:else}
      <OverflowList.Item
        bind:ref={itemRef}
        {value}
        pinned={pinned.includes(value)}
        data-testid={`item-${value}`}
        {...item}>{@render itemBody(value)}</OverflowList.Item
      >
    {/if}
  {/each}
  {#if indicatorSnippet}
    <OverflowList.Indicator bind:ref={indicatorRef} data-testid="indicator" {...indicator}>
      {#snippet children(state)}{@render counted(state)}{/snippet}
    </OverflowList.Indicator>
  {:else}
    <OverflowList.Indicator bind:ref={indicatorRef} data-testid="indicator" {...indicator}>more</OverflowList.Indicator>
  {/if}
  {#if hiddenItems}
    <ul data-testid="hidden-list">
      <OverflowList.HiddenItems>
        {#snippet children(entry)}
          <li data-index={entry.index}>{entry.value}</li>
        {/snippet}
      </OverflowList.HiddenItems>
    </ul>
  {/if}
{/snippet}

{#if renderRoot}
  <OverflowList.Root bind:ref={rootRef} data-testid="root" render={rootRendered} {...root}>
    {@render body()}
  </OverflowList.Root>
{:else}
  <OverflowList.Root bind:ref={rootRef} data-testid="root" {...root}>
    {@render body()}
  </OverflowList.Root>
{/if}
