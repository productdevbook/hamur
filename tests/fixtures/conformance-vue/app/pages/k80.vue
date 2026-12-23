<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { loadK80 } from "#server"

export const reads = { k80: read(loadK80) }
</script>

<script setup lang="ts">
import { computed } from "vue"
import { Link, useData } from "@hamur/adapter-vue"

const data = useData(reads)
const line = computed(() => {
  const value = data.value.k80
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
