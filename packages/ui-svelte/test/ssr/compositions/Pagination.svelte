<script lang="ts">
  import { Pagination } from '../../../src/pagination'
</script>

<Pagination.Root itemCount={95} defaultValue={3} defaultPageSize={20}>
  <Pagination.Previous />
  <Pagination.Collection>
    {#snippet children(entry)}
      {#if entry.type === 'page'}
        <Pagination.Item value={entry.value}>{entry.value}</Pagination.Item>
      {:else}
        <Pagination.Ellipsis />
      {/if}
    {/snippet}
  </Pagination.Collection>
  <Pagination.Next />
  <Pagination.PageSize />
  <Pagination.Status />
</Pagination.Root>
<p>after</p>
