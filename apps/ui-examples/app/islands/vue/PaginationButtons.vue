<script setup lang="ts">
import { ref } from 'vue'
import { Pagination } from '@hamur/ui-vue/pagination'

const page = ref(10)
const reason = ref('none')
function onValueChange(next: number, details: { reason: string }) {
  page.value = next
  reason.value = details.reason
}
</script>

<template>
  <div class="stack">
    <Pagination.Root
      class="pagination"
      :total-pages="20"
      :value="page"
      @value-change="onValueChange"
    >
      <ul class="pagination-list">
        <li><Pagination.First class="pagination-control">«</Pagination.First></li>
        <li><Pagination.Previous class="pagination-control">‹</Pagination.Previous></li>
        <Pagination.Collection v-slot="entry">
          <li>
            <Pagination.Item
              v-if="entry.type === 'page'"
              :value="entry.value"
              class="pagination-item"
            >
              {{ entry.value }}
            </Pagination.Item>
            <Pagination.Ellipsis v-else class="pagination-ellipsis" />
          </li>
        </Pagination.Collection>
        <li><Pagination.Next class="pagination-control">›</Pagination.Next></li>
        <li><Pagination.Last class="pagination-control">»</Pagination.Last></li>
      </ul>
    </Pagination.Root>
    <p class="muted">Page: {{ page }}. Last reason: {{ reason }}</p>
  </div>
</template>
