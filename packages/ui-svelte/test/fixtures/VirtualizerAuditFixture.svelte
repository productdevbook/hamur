<script lang="ts">
  import { untrack } from 'svelte'
  import { Virtualizer } from '../../src/virtualizer'
  import type { VirtualizerGroup } from '../../src/virtualizer'

  let {
    variant = 'list',
    count = 40,
    props = {},
    renderPart = false,
    withTrailing = false,
    withGroupHeader = true,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const items = $derived(Array.from({ length: count }, (_, index) => `Item ${index}`))
  const groups = $derived<VirtualizerGroup<string>[]>(
    [0, 1, 2, 3].map((group) => ({ items: items.slice(group * 10, group * 10 + 10) })),
  )
  let instance = $state<Record<string, any> | null>(null)
  let element = $state<HTMLElement | null>(null)
  $effect(() => {
    const current = instance
    const ref = element
    untrack(() => record('refs', { instance: current, element: ref }))
  })
</script>

{#snippet custom(renderProps: Record<string, any>, state: any)}
  <section data-rendered={`${state.empty}-${state.orientation}`} {...renderProps}>{@render renderProps.children?.()}</section>
{/snippet}

{#snippet more()}<span data-testid="trailing">More</span>{/snippet}

{#snippet moreRow()}<tr data-testid="trailing"><td>More</td></tr>{/snippet}

{#snippet header(group: VirtualizerGroup<string>, index: number, headerProps: Record<string | symbol, any>)}
  <div data-testid={`header-${index}`} {...headerProps}>Group {index}</div>
{/snippet}

{#if variant === 'list'}
  <Virtualizer
    bind:this={instance}
    bind:ref={element}
    data-testid="virtualizer"
    aria-label="Items"
    {items}
    itemHeight={20}
    style="height: 200px"
    trailing={withTrailing ? more : undefined}
    render={renderPart ? custom : undefined}
    {...props}
  >
    {#snippet children(item: string, index: number, rowProps: Record<string | symbol, any>)}
      <div data-testid="item" data-item={item} {...rowProps}>{item}</div>
    {/snippet}
  </Virtualizer>
{:else if variant === 'table'}
  <table>
    <Virtualizer
      bind:this={instance}
      bind:ref={element}
      data-testid="virtualizer"
      layout="table"
      {items}
      itemHeight={20}
      trailing={withTrailing ? moreRow : undefined}
      {...props}
    >
      {#snippet children(item: string, index: number, rowProps: Record<string | symbol, any>)}
        <tr data-testid="item" {...rowProps}><td>{item}</td></tr>
      {/snippet}
    </Virtualizer>
  </table>
{:else if variant === 'grouped'}
  <Virtualizer
    bind:this={instance}
    bind:ref={element}
    data-testid="virtualizer"
    items={groups}
    itemHeight={20}
    style="height: 200px"
    groupHeader={withGroupHeader ? header : undefined}
    {...props}
  >
    {#snippet children(item: string, index: number, rowProps: Record<string | symbol, any>)}
      <div data-testid="item" {...rowProps}>{item}</div>
    {/snippet}
  </Virtualizer>
{/if}
