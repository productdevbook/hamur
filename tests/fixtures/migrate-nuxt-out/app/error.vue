<script setup lang="ts">
import type { ErrorPageProps } from "hamur/app";

defineProps<{ error: ErrorPageProps }>();
</script>

<template>
  <h1>{{ error.statusCode }} {{ error.statusMessage }}</h1>
</template>
