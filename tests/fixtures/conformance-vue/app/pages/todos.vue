<script lang="ts">
import { loadTodos } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { todos: read(loadTodos) }
</script>

<script setup lang="ts">
import { Form, useAction, useData, useForm } from "@hamur/adapter-vue"
import { createTodo, removeTodo } from "#server"
import { computed } from "vue"

const loaded = useData(reads)
const data = computed(() => loaded.value.todos)
const create = useAction(createTodo)
const creating = useForm(createTodo)
const remove = useAction(removeTodo)
const error = () => (create.failure?.data as { errors?: { title?: string } } | undefined)?.errors?.title
</script>

<template>
  <main>
    <h1>Todos</h1>
    <ul>
      <li v-for="todo in data.todos" :key="todo">
        <span>{{ todo }}</span>
        <Form :action="removeTodo">
          <input type="hidden" name="title" :value="todo" />
          <button>Remove {{ todo }}</button>
        </Form>
      </li>
    </ul>
    <p>Todos: {{ data.todos.length }}</p>
    <Form :action="createTodo">
      <input name="title" />
      <button>Add</button>
    </Form>
    <p v-if="creating.pending">Saving…</p>
    <p v-if="error()">Error: {{ error() }}</p>
    <p v-if="remove.state?.removed">Removed: {{ remove.state.removed }}</p>
  </main>
</template>
