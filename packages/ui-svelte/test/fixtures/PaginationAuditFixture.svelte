<script lang="ts">
  import { DirectionProvider } from '../../src/direction-provider'
  import { Pagination } from '../../src/pagination'

  let {
    variant = 'collection',
    root = {},
    first = {},
    previous = {},
    next = {},
    last = {},
    item = {},
    value = {},
    status = {},
    pageSize = {},
    pageSizeChildren = false,
    ellipsis = {},
    withValue = true,
    ref = $bindable(null),
  }: Record<string, any> = $props()
</script>

{#snippet parts()}
  <Pagination.First data-testid="first" {...first}>First</Pagination.First>
  <Pagination.Previous data-testid="previous" {...previous}>Prev</Pagination.Previous>
  <Pagination.Collection>
    {#snippet children(entry, index)}
      {#if entry.type === 'page'}
        <Pagination.Item data-testid="page-{entry.value}" value={entry.value} {...item}>{entry.value}</Pagination.Item>
      {:else}
        <Pagination.Ellipsis data-testid="ellipsis-{entry.position}" {...ellipsis} />
      {/if}
    {/snippet}
  </Pagination.Collection>
  <Pagination.Next data-testid="next" {...next}>Next</Pagination.Next>
  <Pagination.Last data-testid="last" {...last}>Last</Pagination.Last>
  {#if withValue}
    {#if value.snippet}
      <Pagination.Value data-testid="value" {...value}>
        {#snippet children(values)}{values.start}-{values.end} of {values.itemCount}{/snippet}
      </Pagination.Value>
    {:else}
      <Pagination.Value data-testid="value" {...value} />
    {/if}
  {/if}
  <Pagination.Status data-testid="status" {...status} />
  {#if pageSizeChildren}
    <Pagination.PageSize data-testid="page-size" {...pageSize}>
      <option value="5">5 rows</option>
      <option value="10">10 rows</option>
    </Pagination.PageSize>
  {:else}
    <Pagination.PageSize data-testid="page-size" {...pageSize} />
  {/if}
{/snippet}

{#if variant === 'collection'}
  <Pagination.Root data-testid="root" bind:ref {...root}>{@render parts()}</Pagination.Root>
{:else if variant === 'render'}
  <Pagination.Root data-testid="root" {...root}>
    {#snippet render(props: Record<string, any>, state: Record<string, any>)}
      <div {...props} data-seen={String(state.disabled)}>{@render props.children?.()}</div>
    {/snippet}
    <Pagination.Item data-testid="item" value={2} {...item}>
      {#snippet render(props: Record<string, any>, state: Record<string, any>)}
        <button {...props} data-state={`${state.active}-${state.disabled}`}>{@render props.children?.()}</button>
      {/snippet}
      2
    </Pagination.Item>
  </Pagination.Root>
{:else if variant === 'direction'}
  <DirectionProvider direction="rtl">
    <Pagination.Root data-testid="root" {...root}>{@render parts()}</Pagination.Root>
  </DirectionProvider>
{:else if variant === 'ellipsis-alone'}
  <Pagination.Root totalPages={3}>
    <Pagination.Ellipsis data-testid="ellipsis" />
  </Pagination.Root>
{/if}
