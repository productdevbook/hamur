<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData()
</script>

<template>
  <main>
    <h1>K77 signal</h1>
    <p>Data: {{ JSON.stringify(data) }}</p>
  </main>
</template>
