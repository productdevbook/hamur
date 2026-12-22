<script lang="ts">
import { loadK52 } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { k52: read(loadK52) }
</script>

<script setup lang="ts">
import { useFetch } from "@hamur/adapter-vue"

const { data } = useFetch<{ k52: string }>("/api/k52")
</script>

<template>
  <main>
    <h1>K52</h1>
    <p>K52 data: {{ data?.k52 ?? "loading" }}</p>
  </main>
</template>
