<script setup lang="ts">
import { useLazyFetch } from "@hamur/adapter-vue"

const { data, status, pending } = useLazyFetch<{ v: string }>("/api/slow")
</script>

<template>
  <main>
    <p>Lazy fetch: {{ status }} pending={{ pending }} {{ data?.v ?? "none" }}</p>
  </main>
</template>
