<script setup lang="ts">
import { useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <main>
    <h1>K63 slug item</h1>
    <p>K63 slug: {{ String(route.params.slug) }}</p>
  </main>
</template>
