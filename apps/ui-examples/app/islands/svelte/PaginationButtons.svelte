<script lang="ts">
  import { Pagination } from '@hamur/ui-svelte/pagination'

  let page = $state(10)
  let reason = $state('none')
  function onValueChange(next: number, details: { reason: string }) {
    page = next
    reason = details.reason
  }
</script>

<div class="stack">
  <Pagination.Root class="pagination" totalPages={20} value={page} {onValueChange}>
    <ul class="pagination-list">
      <li><Pagination.First class="pagination-control">«</Pagination.First></li>
      <li><Pagination.Previous class="pagination-control">‹</Pagination.Previous></li>
      <Pagination.Collection>
        {#snippet children(entry)}
          <li>
            {#if entry.type === 'page'}
              <Pagination.Item value={entry.value} class="pagination-item">
                {entry.value}
              </Pagination.Item>
            {:else}
              <Pagination.Ellipsis class="pagination-ellipsis" />
            {/if}
          </li>
        {/snippet}
      </Pagination.Collection>
      <li><Pagination.Next class="pagination-control">›</Pagination.Next></li>
      <li><Pagination.Last class="pagination-control">»</Pagination.Last></li>
    </ul>
  </Pagination.Root>
  <p class="muted">Page: {page}. Last reason: {reason}</p>
</div>
