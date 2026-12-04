<script setup lang="ts">
import { useFetch, useHead } from "@hamur/adapter-vue"

useHead({ script: [{ innerHTML: "window.marker=1" }] })
const { data } = useFetch<{ value: string }>("/api/async")
</script>

<template>
  <main>
    <h1>Async: {{ data?.value ?? "loading" }}</h1>
  </main>
</template>
