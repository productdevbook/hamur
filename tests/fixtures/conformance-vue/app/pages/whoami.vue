<script setup lang="ts">
import { useFetch } from "@hamur/adapter-vue"

const { data } = useFetch<{ cookie: string | null }>("/api/whoami")
</script>

<template>
  <main>
    <h1>Cookie: {{ data?.cookie ?? "none" }}</h1>
  </main>
</template>
