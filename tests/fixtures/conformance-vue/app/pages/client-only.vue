<script setup lang="ts">
import { useFetch } from "@hamur/adapter-vue"

const { data, status } = useFetch<number>("/api/n", { server: false })
</script>

<template>
  <main>
    <p>ClientOnly: {{ status }} {{ data ?? "none" }}</p>
  </main>
</template>
