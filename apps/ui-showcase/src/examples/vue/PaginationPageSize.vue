<script setup lang="ts">
import { ref } from 'vue'
import { Pagination } from '@hamur/ui-vue/pagination'

const labels = { pageSize: 'Rows per page' }
const page = ref(5)
const pageSize = ref(10)
const reason = ref('none')
function onValueChange(next: number, details: { reason: string }) {
  page.value = next
  reason.value = details.reason
}
</script>

<template>
  <div class="stack">
    <Pagination.Root
      class="pagination pagination-compact"
      :item-count="95"
      :value="page"
      :page-size="pageSize"
      :labels="labels"
      @value-change="onValueChange"
      @page-size-change="(size: number) => (pageSize = size)"
    >
      <label class="pagination-page-size-label">
        Rows per page
        <Pagination.PageSize class="pagination-page-size" :options="[10, 20, 50]" />
      </label>
      <Pagination.Value class="pagination-value" v-slot="{ start, end, itemCount }">
        Showing {{ start }}–{{ end }} of {{ itemCount }}
      </Pagination.Value>
      <Pagination.Previous class="pagination-control">‹</Pagination.Previous>
      <Pagination.Next class="pagination-control">›</Pagination.Next>
      <Pagination.Status />
    </Pagination.Root>
    <p class="muted">Page: {{ page }}. Page size: {{ pageSize }}. Last reason: {{ reason }}</p>
  </div>
</template>
