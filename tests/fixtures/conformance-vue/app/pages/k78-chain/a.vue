<script lang="ts">
import { k78Row } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { k78Row: read(k78Row, { chain: "a" }) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import { computed } from "vue"

const loaded = useData(reads)
const data = computed(() => loaded.value.k78Row)
</script>

<template>
  <main>
    <h1>K78 chain a</h1>
    <p>Data: {{ JSON.stringify(data) }}</p>
  </main>
</template>
