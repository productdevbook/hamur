<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { loadK59Child } from "#server"

export const meta = { layout: "k59" }

export const reads = { k59Child: read(loadK59Child) }
</script>

<template>
  <p>K59 child page</p>
</template>
