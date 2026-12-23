<script setup lang="ts">
import { useFetch, useHead } from "@hamur/adapter-vue"

useHead({ script: [{ innerHTML: "window.marker=1" }] })
const { data } = await useFetch<{ value: string }>("/api/async")
if (!data.value) throw new Error("the await left the page without its data")
</script>

<template>
  <main>
    <h1>Async: {{ data?.value ?? "loading" }}</h1>
  </main>
</template>
