<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { listTasks } from "#server"

export const meta = { layout: false }

export const reads = { tasks: read(listTasks, { list: "all" }) }
</script>

<script setup lang="ts">
import { Form, useData } from "@hamur/adapter-vue"
import { addTask } from "#server"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>Tasks</h1>
    <p>List: {{ data.tasks.join(", ") }}</p>
    <Form :action="addTask">
      <input type="hidden" name="text" value="added" />
      <button>Save</button>
    </Form>
  </main>
</template>
