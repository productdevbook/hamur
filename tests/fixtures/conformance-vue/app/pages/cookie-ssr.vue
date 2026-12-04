<script setup lang="ts">
import { useFetch } from "@hamur/adapter-vue"

const { data } = useFetch<{ ok: boolean }>("/api/k37")
</script>

<template>
  <main>
    <h1>OK: {{ data?.ok ?? "loading" }}</h1>
  </main>
</template>
