<script lang="ts">
import k80ctx from "../middleware/k80ctx.ts"

export const meta = { middleware: [k80ctx] }
</script>

<script setup lang="ts">
import { computed } from "vue"
import { Link, useData } from "@hamur/adapter-vue"

const data = useData()
const line = computed(() => {
  const value = data.value as { user: string; greeting: string; side: string }
  return `K80 user: ${value.user} · ${value.greeting} · set on ${value.side}`
})
</script>

<template>
  <main>
    <h1>K80</h1>
    <p>{{ line }}</p>
    <p><Link to="/k80?again=1">K80 again</Link></p>
  </main>
</template>
