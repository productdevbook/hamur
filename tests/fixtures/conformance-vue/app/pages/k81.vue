<script setup lang="ts">
import { computed } from "vue"
import { useAction, useAsyncData } from "@hamur/adapter-vue"
import { can } from "hamur/app"
import { k81Read, k81Toggle } from "#server"

const { data } = useAsyncData(k81Read)
const toggle = useAction(k81Toggle)
const allowed = computed(() => {
  void toggle.state
  return can("update", { type: "Document", id: "k81" })
})
</script>

<template>
  <main>
    <h1>K81</h1>
    <p>K81 note: {{ data ?? "none" }}</p>
    <p>K81 locked: {{ toggle.state ?? "none" }}</p>
    <p v-if="allowed"><button type="button">K81 Rename</button></p>
    <p><button type="button" @click="toggle.run()">K81 Toggle lock</button></p>
  </main>
</template>
