<script setup lang="ts">
import { Pagination } from '@hamur/ui-vue/pagination'
</script>

<template>
  <div class="stack">
    <Pagination.Root class="pagination" :total-pages="10" :default-value="5" focus-mode="roving">
      <ul class="pagination-list">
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
      </ul>
    </Pagination.Root>
    <p class="muted">
      One Tab stop for the pages. The arrow keys, Home and End move between them; Enter or Space
      opens the focused page.
    </p>
  </div>
</template>
