<script setup lang="ts">
import { useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <main>
    <h1>Navigate state target</h1>
    <p>State from: {{ route.state.from ?? "none" }}</p>
  </main>
</template>
