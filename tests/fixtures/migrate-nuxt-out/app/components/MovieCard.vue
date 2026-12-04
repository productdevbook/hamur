<script setup lang="ts">
import { Link } from "@hamur/adapter-vue";

defineProps<{ movie: { id: number; title: string } }>();
</script>

<template>
  <Link :to="`/movie/${movie.id}`">{{ movie.title }}</Link>
</template>
