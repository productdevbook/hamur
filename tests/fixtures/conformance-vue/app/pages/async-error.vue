<script setup lang="ts">
import { computed } from "vue"
import { useAsyncData } from "@hamur/adapter-vue"

const { error } = useAsyncData("k35", async (): Promise<string> => {
  throw new Error("k35-secret")
})
const failure = computed(() => error.value as { message?: string; status?: number } | undefined)
</script>

<template>
  <main>
    <h1>Async error</h1>
    <p>Error: {{ failure?.message }} ({{ failure?.status }})</p>
  </main>
</template>
