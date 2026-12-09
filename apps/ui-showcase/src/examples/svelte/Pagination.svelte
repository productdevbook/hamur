<script lang="ts">
  import { Pagination } from '@hamur/ui-svelte/pagination'
  import { play } from '../play'

  const href = (page: number) => `?page=${page}`
  // A router takes the link here; the example stays on its page.
  const stay = (_page: number, details: { event: Event }) => details.event.preventDefault()
</script>

<Pagination.Root
  class="pagination"
  totalPages={10}
  defaultValue={4}
  getPageHref={href}
  {...play('Root', { onValueChange: stay })}
>
  <ul class="pagination-list">
    <li>
      <Pagination.Previous class="pagination-control" {...play('Previous')}>
        Previous
      </Pagination.Previous>
    </li>
    <Pagination.Collection {...play('Collection')}>
      {#snippet children(entry)}
        <li>
          {#if entry.type === 'page'}
            <Pagination.Item value={entry.value} class="pagination-item" {...play('Item')}>
              {entry.value}
            </Pagination.Item>
          {:else}
            <Pagination.Ellipsis class="pagination-ellipsis" {...play('Ellipsis')} />
          {/if}
        </li>
      {/snippet}
    </Pagination.Collection>
    <li>
      <Pagination.Next class="pagination-control" {...play('Next')}>Next</Pagination.Next>
    </li>
  </ul>
</Pagination.Root>
