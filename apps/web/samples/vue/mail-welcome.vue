<script setup lang="ts">
defineProps<{ name: string }>()
</script>

<template>
  <div style="font-family: system-ui, sans-serif; padding: 24px">
    <h1 style="font-size: 20px">Welcome, {{ name }}</h1>
    <p><a href="/dashboard">Open your dashboard</a></p>
  </div>
</template>
