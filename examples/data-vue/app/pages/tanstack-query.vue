<script setup lang="ts">
import { ref } from "vue"
import { useData } from "@hamur/adapter-vue"
import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query"
import { addTodo, listTodos } from "#server"
import type { Route } from "./+types/tanstack-query"

const seed = useData<Route.Name>()
const queryClient = useQueryClient()
const title = ref("")
const todos = useQuery({
  queryKey: ["todos"],
  queryFn: () => listTodos(),
  initialData: seed.value.todos,
  staleTime: 30_000,
})
const add = useMutation({
  mutationFn: (value: string) => addTodo({ title: value }),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
})

function submit() {
  add.mutate(title.value)
  title.value = ""
}
</script>

<template>
  <main>
    <h1>TanStack Query</h1>
    <ul>
      <li v-for="todo in todos.data.value" :key="todo.id">{{ todo.title }}</li>
    </ul>
    <form @submit.prevent="submit">
      <input v-model="title" />
      <button :disabled="add.isPending.value">Add</button>
    </form>
  </main>
</template>
