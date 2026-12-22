<script lang="ts">
import { loadParentChild } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { page: read(loadParentChild) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <p>Child data: {{ data.page.child }}</p>
</template>
