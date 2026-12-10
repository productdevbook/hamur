<script setup lang="ts">
import { ref } from 'vue'
import { Pagination } from '@hamur/ui-vue/pagination'

// A cursor-paged feed: the server says whether more pages follow, never how many there are.
const LOADED_PAGES = 4
const page = ref(1)
</script>

<template>
  <div class="stack">
    <Pagination.Root
      class="pagination"
      :value="page"
      :has-next-page="page < LOADED_PAGES"
      @value-change="(next: number) => (page = next)"
    >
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
      <Pagination.Value class="pagination-value" />
    </Pagination.Root>
    <p class="muted">{{ page < LOADED_PAGES ? 'More results follow.' : 'No more results.' }}</p>
  </div>
</template>
