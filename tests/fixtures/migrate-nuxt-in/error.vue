<script setup lang="ts">
import type { NuxtError } from "#app";

defineProps<{ error: NuxtError }>();
</script>

<template>
  <h1>{{ error.statusCode }} {{ error.statusMessage }}</h1>
</template>
