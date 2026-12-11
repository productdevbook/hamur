<script lang="ts">
  import { Pagination } from '@hamur/ui-svelte/pagination'

  const PAGE_SIZE = 5
  const invoices = Array.from({ length: 23 }, (_, i) => ({
    id: `INV-${1001 + i}`,
    amount: `$${(120 + i * 15).toFixed(2)}`,
  }))

  let page = $state(1)
  const rows = $derived(invoices.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE))
</script>

<div class="stack">
  <table class="pagination-table">
    <thead>
      <tr>
        <th scope="col">Invoice</th>
        <th scope="col">Amount</th>
      </tr>
    </thead>
    <tbody>
      {#each rows as row (row.id)}
        <tr>
          <td>{row.id}</td>
          <td>{row.amount}</td>
        </tr>
      {/each}
    </tbody>
  </table>
  <Pagination.Root
    class="pagination pagination-compact"
    aria-label="Invoice pages"
    itemCount={invoices.length}
    pageSize={PAGE_SIZE}
    value={page}
    onValueChange={(next) => (page = next)}
  >
    <Pagination.First class="pagination-control">«</Pagination.First>
    <Pagination.Previous class="pagination-control">‹</Pagination.Previous>
    <Pagination.Value class="pagination-value" />
    <Pagination.Next class="pagination-control">›</Pagination.Next>
    <Pagination.Last class="pagination-control">»</Pagination.Last>
  </Pagination.Root>
</div>
