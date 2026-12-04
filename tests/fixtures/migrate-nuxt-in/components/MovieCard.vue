<script setup lang="ts">
defineProps<{ movie: { id: number; title: string } }>();
</script>

<template>
  <NuxtLink :to="`/movie/${movie.id}`">{{ movie.title }}</NuxtLink>
</template>
