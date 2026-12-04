<script setup lang="ts">
import { ref } from "vue"
import { Link, useSnapshot } from "@hamur/adapter-vue"

const note = ref<HTMLTextAreaElement | null>(null)
useSnapshot("note", {
  capture: () => note.value?.value ?? "",
  restore: (value: string) => {
    if (note.value) note.value.value = value
  },
})
</script>

<template>
  <section>
    <h1>Snapshot</h1>
    <textarea ref="note" name="snapshot-note"></textarea>
    <p><Link to="/about">Leave snapshot</Link></p>
  </section>
</template>
