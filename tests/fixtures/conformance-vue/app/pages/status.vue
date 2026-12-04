<script setup lang="ts">
import { Form, useData } from "@hamur/adapter-vue"
import { actionStatus } from "#server"
import SubmitButton from "../components/SubmitButton.vue"

const data = useData<{ saved: number }>()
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
