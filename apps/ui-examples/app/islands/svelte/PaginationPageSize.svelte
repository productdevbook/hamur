<script lang="ts">
  import { Pagination } from '@hamur/ui-svelte/pagination'

  const labels = { pageSize: 'Rows per page' }
  let page = $state(5)
  let pageSize = $state(10)
  let reason = $state('none')
  function onValueChange(next: number, details: { reason: string }) {
    page = next
    reason = details.reason
  }
</script>

<div class="stack">
  <Pagination.Root
    class="pagination pagination-compact"
    itemCount={95}
    value={page}
    {onValueChange}
    {pageSize}
    onPageSizeChange={(size) => (pageSize = size)}
    {labels}
  >
    <label class="pagination-page-size-label">
      Rows per page
      <Pagination.PageSize class="pagination-page-size" options={[10, 20, 50]} />
    </label>
    <Pagination.Value class="pagination-value">
      {#snippet children({ start, end, itemCount })}
        Showing {start}–{end} of {itemCount}
      {/snippet}
    </Pagination.Value>
    <Pagination.Previous class="pagination-control">‹</Pagination.Previous>
    <Pagination.Next class="pagination-control">›</Pagination.Next>
    <Pagination.Status />
  </Pagination.Root>
  <p class="muted">Page: {page}. Page size: {pageSize}. Last reason: {reason}</p>
</div>
