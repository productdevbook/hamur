<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { k77Chained } from "#server"

export const reads = { chained: read(k77Chained) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>K77 child</h1>
    <p>Data: {{ JSON.stringify(data) }}</p>
  </main>
</template>
