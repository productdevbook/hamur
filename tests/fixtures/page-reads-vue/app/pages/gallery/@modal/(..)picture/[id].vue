<script lang="ts">
import { param, read } from "@hamur/adapter-vue"
import { getSection } from "#server"

export const reads = { section: read(getSection, { id: param("id") }) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <p>Over the gallery: {{ data.section.name }}</p>
</template>
