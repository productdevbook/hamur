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
