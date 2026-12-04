<script setup lang="ts">
import { useAsyncData, useFetch } from "@hamur/adapter-vue"

const slow = useFetch<{ v: string }>("/api/slow", { key: "pending-slow", lazy: true })
const fail = useAsyncData<string>(
  "pending-fail",
  async () => {
    await new Promise((resolve) => setTimeout(resolve, 100))
    throw new Error("nope")
  },
  { server: false },
)
</script>

<template>
  <main>
    <h1>Pending</h1>
    <p>Slow: {{ slow.status }} pending={{ slow.pending }}</p>
    <p>Fail: {{ fail.status }} pending={{ fail.pending }}</p>
    <button @click="slow.refresh()">Refresh slow</button>
    <button @click="slow.clear()">Clear slow</button>
  </main>
</template>
