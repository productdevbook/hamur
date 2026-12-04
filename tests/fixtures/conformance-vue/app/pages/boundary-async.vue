<script setup lang="ts">
import { ErrorBoundary } from "@hamur/adapter-vue"
import LateThrower from "../components/LateThrower.vue"

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
</script>

<template>
  <main>
    <h1>Async boundary</h1>
    <ErrorBoundary>
      <Suspense>
        <LateThrower />
      </Suspense>
      <template #fallback="{ error }">
        <p>Caught: {{ message(error) }}</p>
      </template>
    </ErrorBoundary>
  </main>
</template>
