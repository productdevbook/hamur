<script setup lang="ts">
import { computed, ref } from 'vue'
import { DataTable } from '@hamur/ui-vue/data-table'
import { Pagination } from '@hamur/ui-vue/pagination'
import { play } from '../play'

const PAGE_SIZE = 5
const invoices = Array.from({ length: 23 }, (_, i) => ({
  value: `INV-${1001 + i}`,
  customer: ['Ada', 'Grace', 'Alan', 'Katherine', 'Edsger'][i % 5],
  amount: `$${(120 + i * 15).toFixed(2)}`,
}))

const page = ref(1)
const rows = computed(() => invoices.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))
</script>

<template>
  <div class="stack">
    <DataTable.Root class="data-table" aria-label="Invoices" grid v-bind="play('Root')">
      <DataTable.Header>
        <DataTable.Row>
          <DataTable.ColumnHeader class="data-table-head">Invoice</DataTable.ColumnHeader>
          <DataTable.ColumnHeader class="data-table-head">Customer</DataTable.ColumnHeader>
          <DataTable.ColumnHeader class="data-table-head data-table-number"
            >Amount</DataTable.ColumnHeader
          >
        </DataTable.Row>
      </DataTable.Header>
      <DataTable.Body>
        <DataTable.Row
          v-for="invoice in rows"
          :key="invoice.value"
          :value="invoice.value"
          class="data-table-row"
        >
          <DataTable.RowHeader class="data-table-cell" v-bind="play('RowHeader')">{{
            invoice.value
          }}</DataTable.RowHeader>
          <DataTable.Cell class="data-table-cell" v-bind="play('Cell')">{{
            invoice.customer
          }}</DataTable.Cell>
          <DataTable.Cell class="data-table-cell data-table-number">{{
            invoice.amount
          }}</DataTable.Cell>
        </DataTable.Row>
      </DataTable.Body>
    </DataTable.Root>
    <Pagination.Root
      class="pagination pagination-compact"
      aria-label="Invoice pages"
      :item-count="invoices.length"
      :page-size="PAGE_SIZE"
      :value="page"
      @value-change="(next: number) => (page = next)"
    >
      <Pagination.Previous class="pagination-control">‹</Pagination.Previous>
      <Pagination.Value class="pagination-value" />
      <Pagination.Next class="pagination-control">›</Pagination.Next>
    </Pagination.Root>
  </div>
</template>
