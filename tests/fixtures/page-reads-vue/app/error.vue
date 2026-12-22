<script setup lang="ts">
defineProps<{ error: { status: number; message: string } }>()
</script>

<template>
  <main>
    <h1>Error page</h1>
    <p>{{ error.status }}</p>
  </main>
</template>
