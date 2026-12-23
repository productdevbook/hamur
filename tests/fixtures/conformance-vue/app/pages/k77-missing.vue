<script lang="ts">
import { k77Missing } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { value: read(k77Missing) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>K77 missing</h1>
    <p>Data: {{ JSON.stringify(data) }}</p>
  </main>
</template>
