<script setup lang="ts">
import { ErrorBoundary } from "@hamur/adapter-vue"

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
</script>

<template>
  <div>
    <header>Keep layout</header>
    <ErrorBoundary>
      <slot />
      <template #fallback="{ error }">
        <p>Layout caught: {{ message(error) }}</p>
      </template>
    </ErrorBoundary>
  </div>
</template>
