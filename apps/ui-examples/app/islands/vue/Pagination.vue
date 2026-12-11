<script setup lang="ts">
import { Pagination } from '@hamur/ui-vue/pagination'
import { play } from './_play'

const href = (page: number) => `?page=${page}`
// A router takes the link here; the example stays on its page.
const stay = (_page: number, details: { event: Event }) => details.event.preventDefault()
</script>

<template>
  <Pagination.Root
    class="pagination"
    :total-pages="10"
    :default-value="4"
    :get-page-href="href"
    v-bind="play('Root')"
    @value-change="stay"
  >
    <ul class="pagination-list">
      <li>
        <Pagination.Previous class="pagination-control" v-bind="play('Previous')">
          Previous
        </Pagination.Previous>
      </li>
      <Pagination.Collection v-slot="entry" v-bind="play('Collection')">
        <li>
          <Pagination.Item
            v-if="entry.type === 'page'"
            :value="entry.value"
            class="pagination-item"
            v-bind="play('Item')"
          >
            {{ entry.value }}
          </Pagination.Item>
          <Pagination.Ellipsis v-else class="pagination-ellipsis" v-bind="play('Ellipsis')" />
        </li>
      </Pagination.Collection>
      <li>
        <Pagination.Next class="pagination-control" v-bind="play('Next')">Next</Pagination.Next>
      </li>
    </ul>
  </Pagination.Root>
</template>
