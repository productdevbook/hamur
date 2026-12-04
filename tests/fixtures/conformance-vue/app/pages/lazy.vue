<script setup lang="ts">
import { useFetch } from "@hamur/adapter-vue"

const { data, status } = useFetch<{ v: string }>("/api/slow", { lazy: true })
</script>

<template>
  <main>
    <p>Lazy: {{ status }} {{ data?.v ?? "none" }}</p>
  </main>
</template>
