<script setup lang="ts">
import { computed, ref } from 'vue'
import { Pagination } from '@hamur/ui-vue/pagination'

const PAGE_SIZE = 5
const invoices = Array.from({ length: 23 }, (_, i) => ({
  id: `INV-${1001 + i}`,
  amount: `$${(120 + i * 15).toFixed(2)}`,
}))

const page = ref(1)
const rows = computed(() => invoices.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))
</script>

<template>
  <div class="stack">
    <table class="pagination-table">
      <thead>
        <tr>
          <th scope="col">Invoice</th>
          <th scope="col">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id">
          <td>{{ row.id }}</td>
          <td>{{ row.amount }}</td>
        </tr>
      </tbody>
    </table>
    <Pagination.Root
      class="pagination pagination-compact"
      aria-label="Invoice pages"
      :item-count="invoices.length"
      :page-size="PAGE_SIZE"
      :value="page"
      @value-change="(next: number) => (page = next)"
    >
      <Pagination.First class="pagination-control">«</Pagination.First>
      <Pagination.Previous class="pagination-control">‹</Pagination.Previous>
      <Pagination.Value class="pagination-value" />
      <Pagination.Next class="pagination-control">›</Pagination.Next>
      <Pagination.Last class="pagination-control">»</Pagination.Last>
    </Pagination.Root>
  </div>
</template>
