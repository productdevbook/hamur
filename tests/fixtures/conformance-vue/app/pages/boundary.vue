<script setup lang="ts">
import { ErrorBoundary } from "@hamur/adapter-vue"
import Thrower from "../components/Thrower.vue"

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
</script>

<template>
  <main>
    <h1>Boundary</h1>
    <ErrorBoundary>
      <Thrower />
      <template #fallback="{ error }">
        <p>Caught: {{ message(error) }}</p>
      </template>
    </ErrorBoundary>
  </main>
</template>
