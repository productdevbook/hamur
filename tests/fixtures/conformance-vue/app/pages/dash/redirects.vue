<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { loadDashRedirects } from "#server"

export const reads = { dashRedirects: read(loadDashRedirects) }
</script>

<template>
  <h1>K61 redirects</h1>
</template>
