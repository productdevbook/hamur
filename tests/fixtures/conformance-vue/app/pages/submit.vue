<script setup lang="ts">
import { ref } from "vue"
import { Form, useAction } from "@hamur/adapter-vue"
import { saveSubmit } from "#server"

const search = ref(false)
const save = useAction(saveSubmit)
</script>

<template>
  <main>
    <h1>Submit</h1>
    <button type="button" @click="save.run({ title: 'json' })">Submit JSON</button>
    <p>Saved: {{ save.state?.saved ?? "none" }}</p>
    <button @click="search = true">Use URL</button>
    <Form :action="search ? '/about' : saveSubmit">
      <button>Follow action</button>
    </Form>
  </main>
</template>
