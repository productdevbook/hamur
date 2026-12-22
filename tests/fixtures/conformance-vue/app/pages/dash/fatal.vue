<script lang="ts">
import { loadDashFatal } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { dashFatal: read(loadDashFatal) }
</script>

<template>
  <h1>K61 fatal</h1>
</template>
