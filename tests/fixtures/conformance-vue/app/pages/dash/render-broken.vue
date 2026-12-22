<script lang="ts">
import { loadK61RenderBroken } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { k61RenderBroken: read(loadK61RenderBroken) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import { computed } from "vue"

const loaded = useData(reads)
const data = computed(() => loaded.value.k61RenderBroken)
if (data.value.broken) throw new Error("K61 render broke")
</script>

<template>
  <h1>K61 render ok</h1>
</template>
