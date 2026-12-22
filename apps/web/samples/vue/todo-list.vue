<script lang="ts">
import { read, searchParam } from "@hamur/adapter-vue"
import { pageTodos } from "#server"

export const reads = { page: read(pageTodos, { cursor: searchParam("cursor"), limit: 10 }) }
</script>

<script setup lang="ts">
import { Link, useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <ul>
      <li v-for="todo in data.page.items" :key="todo.id">{{ todo.title }}</li>
    </ul>
    <Link v-if="data.page.nextCursor" :to="`/todos?cursor=${data.page.nextCursor}`">Next page</Link>
    <p v-else>That is every todo.</p>
  </main>
</template>
