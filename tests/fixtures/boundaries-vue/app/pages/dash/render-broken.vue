<script lang="ts">
import { loadRenderBroken } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { renderBroken: read(loadRenderBroken) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
if (data.value.renderBroken.broken) throw new Error("render broke")
</script>

<template>
  <h1>Render page ok</h1>
</template>
