<script setup lang="ts">
import { useAction } from "@hamur/adapter-vue"
import { saveSubmit } from "#server"

const save = useAction(saveSubmit)
</script>

<template>
  <main>
    <h1>Submit</h1>
    <button type="button" @click="save.run({ title: 'json' })">Submit JSON</button>
    <p>Saved: {{ save.state?.saved ?? "none" }}</p>
  </main>
</template>
