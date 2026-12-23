<script lang="ts">
import { read, searchParam } from "@hamur/adapter-vue"
import { k77Aborted } from "#server"

export const reads = { aborted: read(k77Aborted, { wait: searchParam("wait") }) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>K77 signal</h1>
    <p>Data: {{ JSON.stringify(data) }}</p>
  </main>
</template>
