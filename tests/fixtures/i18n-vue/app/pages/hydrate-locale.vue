<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData<{ code: string }>()
</script>

<template>
  <main>
    <h1>Hydrate locale</h1>
    <p>Locale: {{ data.code }}</p>
  </main>
</template>
