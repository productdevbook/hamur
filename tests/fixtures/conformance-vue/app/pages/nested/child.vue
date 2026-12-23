<script lang="ts">
import { loadNestedChild } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { nestedChild: read(loadNestedChild) }
</script>

<script setup lang="ts">
import { useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <div>
    <p>Child</p>
    <p>Matched: {{ route.matched.map((match) => `${match.name}:${match.path}`).join(",") }}</p>
    <pre>{{ JSON.stringify(route.matched) }}</pre>
  </div>
</template>
