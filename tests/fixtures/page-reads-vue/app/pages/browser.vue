<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { getVisit } from "#server"

export const meta = { ssr: false, layout: false }

export const reads = { visit: read(getVisit) }

document.documentElement.dataset.browser = "loaded"
</script>

<template>
  <main>
    <h1>Browser</h1>
  </main>
</template>
