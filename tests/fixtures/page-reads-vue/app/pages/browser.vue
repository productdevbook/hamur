<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { getVisit } from "#server"

export const meta = { ssr: false, layout: false }

export const reads = { visit: read(getVisit) }

document.documentElement.dataset.browser = "loaded"
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>Browser</h1>
    <p>Visit {{ data.visit.run }} of the browser</p>
  </main>
</template>
