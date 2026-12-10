<script lang="ts">
  import { Pagination } from '@hamur/ui-svelte/pagination'

  // A cursor-paged feed: the server says whether more pages follow, never how many there are.
  const LOADED_PAGES = 4
  let page = $state(1)
</script>

<div class="stack">
  <Pagination.Root
    class="pagination"
    value={page}
    onValueChange={(next) => (page = next)}
    hasNextPage={page < LOADED_PAGES}
  >
    <ul class="pagination-list">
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
    </ul>
    <Pagination.Value class="pagination-value" />
  </Pagination.Root>
  <p class="muted">{page < LOADED_PAGES ? 'More results follow.' : 'No more results.'}</p>
</div>
