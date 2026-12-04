<script setup lang="ts">
import { useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <main>
    <h1>K63 integer item</h1>
    <p>K63 id: {{ String(route.params.id) }}</p>
  </main>
</template>
