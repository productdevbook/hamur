<script lang="ts">
import { loadK61Broken } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { k61Broken: read(loadK61Broken) }
</script>

<template>
  <h1>K61 broken ok</h1>
</template>
