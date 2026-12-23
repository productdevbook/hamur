<script lang="ts">
import { loadStatus } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { status: read(loadStatus) }
</script>

<script setup lang="ts">
import { Form, useData } from "@hamur/adapter-vue"
import { actionStatus } from "#server"
import SubmitButton from "../components/SubmitButton.vue"
import { computed } from "vue"

const loaded = useData(reads)
const data = computed(() => loaded.value.status)
</script>

<template>
  <main>
    <h1>Status</h1>
    <p>Saved: {{ data.saved }}</p>
    <Form :action="actionStatus">
      <input name="title" value="x" />
      <SubmitButton />
    </Form>
  </main>
</template>
