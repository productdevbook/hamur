<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData<{ text: string }>()
</script>

<template>
  <main>
    <h1>Big data</h1>
    <p>Big: {{ data.text.length }} {{ data.text.slice(-3) }}</p>
  </main>
</template>
