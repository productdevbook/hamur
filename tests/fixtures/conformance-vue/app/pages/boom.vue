<script lang="ts">
import { loadBoom } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { boom: read(loadBoom) }
</script>

<template>
  <main>
    <h1>Boom</h1>
  </main>
</template>
