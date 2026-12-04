<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData()
</script>

<template>
  <main>
    <h1>K78 chain b</h1>
    <p>Data: {{ JSON.stringify(data) }}</p>
  </main>
</template>
