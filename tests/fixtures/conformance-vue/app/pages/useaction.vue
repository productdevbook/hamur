<script lang="ts">
import { loadUseaction } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { useaction: read(loadUseaction) }
</script>

<script setup lang="ts">
import { Form, useAction, useData } from "@hamur/adapter-vue"
import { addTodo, getTime } from "#server"
import FnPending from "../components/FnPending.vue"
import { computed } from "vue"

const loaded = useData(reads)
const data = computed(() => loaded.value.useaction)
const add = useAction(addTodo)
const time = useAction(getTime)
const stamp = (value: unknown) => (value instanceof Date ? `Date ${value.toISOString()}` : "none")
const addTwo = () => {
  void add.run("first")
  void add.run("second")
}
</script>

<template>
  <main>
    <h1>Use action</h1>
    <ul>
      <li v-for="(todo, at) in data.todos" :key="at">{{ todo }}</li>
    </ul>
    <p>Todos: {{ data.todos.length }}</p>
    <p>Pending: {{ add.pending }}</p>
    <p>Last: {{ add.state ?? "none" }}</p>
    <p>Time: {{ stamp(time.state) }}</p>
    <button type="button" @click="time.run()">Get time</button>
    <button type="button" @click="add.run('one')">Add todo</button>
    <button type="button" @click="addTwo">Add two</button>
    <Form :action="addTodo">
      <input name="title" value="nojs" />
      <button>Add no JS</button>
      <FnPending />
    </Form>
  </main>
</template>
