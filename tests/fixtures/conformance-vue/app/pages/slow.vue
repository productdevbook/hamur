<script lang="ts">
import { loadK61Slow } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { k61Slow: read(loadK61Slow) }
</script>

<template>
  <h1 id="slow">K61 slow</h1>
</template>
