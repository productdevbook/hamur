<script setup lang="ts">
import { Link, useData } from "@hamur/adapter-vue"

interface TodoPage {
  items: Array<{ id: number; title: string }>
  nextCursor: string | null
}

const data = useData<TodoPage>()
</script>

<template>
  <main>
    <ul>
      <li v-for="todo in data.items" :key="todo.id">{{ todo.title }}</li>
    </ul>
    <Link v-if="data.nextCursor" :to="`/todos?cursor=${data.nextCursor}`">Next page</Link>
    <p v-else>That is every todo.</p>
  </main>
</template>
