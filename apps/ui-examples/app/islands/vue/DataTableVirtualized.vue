<script setup lang="ts">
import { computed, ref } from 'vue'
import { DataTable } from '@hamur/ui-vue/data-table'
import { play } from './_play'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 36
const HEAD = 36
const VIEWPORT = 288
const OVERSCAN = 10
const COUNT = 1000

// Every row's value, mounted or not: Ctrl+End, the page keys and select-all work on it.
const orders = Array.from({ length: COUNT }, (_, index) => index + 1)
const label = (order: number) => `Order ${String(order).padStart(4, '0')}`
const customers = ['Ada', 'Grace', 'Alan', 'Katherine', 'Edsger', 'Barbara', 'John']
const total = (order: number) => `$${((order * 37) % 900) + 20}.00`

const scroller = ref<HTMLElement | null>(null)
const scrollTop = ref(0)
const first = computed(() => Math.max(0, Math.floor(scrollTop.value / ROW) - OVERSCAN))
const rows = computed(() =>
  orders.slice(
    first.value,
    Math.min(COUNT, Math.ceil((scrollTop.value + VIEWPORT) / ROW) + OVERSCAN),
  ),
)

// The table asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
function scrollToIndex(index: number) {
  const element = scroller.value
  if (!element) {
    return
  }
  const top = index * ROW
  if (top < element.scrollTop) {
    element.scrollTop = top
  } else if (top + ROW + HEAD > element.scrollTop + element.clientHeight) {
    element.scrollTop = top + ROW + HEAD - element.clientHeight
  }
  scrollTop.value = element.scrollTop
}
</script>

<template>
  <div
    ref="scroller"
    class="data-table-scroller"
    @scroll="scrollTop = ($event.currentTarget as HTMLElement).scrollTop"
  >
    <DataTable.Root
      class="data-table data-table-virtual"
      aria-label="1,000 orders"
      grid
      :rows="orders"
      virtualized
      v-bind="play('Root')"
      @row-highlighted="(_row: number, details: { index: number }) => scrollToIndex(details.index)"
    >
      <DataTable.Header class="data-table-virtual-head">
        <DataTable.Row class="data-table-virtual-row">
          <DataTable.ColumnHeader class="data-table-head">Order</DataTable.ColumnHeader>
          <DataTable.ColumnHeader class="data-table-head">Customer</DataTable.ColumnHeader>
          <DataTable.ColumnHeader class="data-table-head data-table-number"
            >Total</DataTable.ColumnHeader
          >
        </DataTable.Row>
      </DataTable.Header>
      <DataTable.Body class="data-table-virtual-body" :style="{ height: `${COUNT * ROW}px` }">
        <DataTable.Row
          v-for="(order, offset) in rows"
          :key="order"
          :value="order"
          :index="first + offset"
          class="data-table-row data-table-virtual-row"
          :style="{ transform: `translateY(${(first + offset) * ROW}px)` }"
          v-bind="play('Row')"
        >
          <DataTable.RowHeader class="data-table-cell" v-bind="play('RowHeader')">{{
            label(order)
          }}</DataTable.RowHeader>
          <DataTable.Cell class="data-table-cell" v-bind="play('Cell')">{{
            customers[order % customers.length]
          }}</DataTable.Cell>
          <DataTable.Cell class="data-table-cell data-table-number">{{
            total(order)
          }}</DataTable.Cell>
        </DataTable.Row>
      </DataTable.Body>
    </DataTable.Root>
  </div>
</template>
