<script setup lang="ts">
import { Form, useAction, useData } from "@hamur/adapter-vue"
import { addTodo, clearTodos } from "#server"

const data = useData<{ todos: Array<{ id: number; title: string }> }>()
const add = useAction(addTodo)
const failure = () => (add.failure?.data as { title?: string } | undefined)?.title
</script>

<template>
  <main>
    <h1>Database</h1>
    <ul>
      <li v-for="todo in data.todos" :key="todo.id">{{ todo.title }}</li>
    </ul>
    <Form :action="addTodo">
      <input name="title" />
      <button>Add todo</button>
    </Form>
    <Form :action="clearTodos">
      <button>Clear todos</button>
    </Form>
    <p v-if="failure()">{{ failure() }}</p>
  </main>
</template>
