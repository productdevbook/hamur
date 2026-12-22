<script lang="ts">
import { k78Row } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { k78Row: read(k78Row, { chain: "b" }) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import { computed } from "vue"

const loaded = useData(reads)
const data = computed(() => loaded.value.k78Row)
</script>

<template>
  <main>
    <h1>K78 chain b</h1>
    <p>Data: {{ JSON.stringify(data) }}</p>
  </main>
</template>
