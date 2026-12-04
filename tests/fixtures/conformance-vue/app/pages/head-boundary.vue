<script setup lang="ts">
import { ErrorBoundary, Link } from "@hamur/adapter-vue"
import HeadThrower from "../components/HeadThrower.vue"

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
</script>

<template>
  <main>
    <h1>Head boundary</h1>
    <ErrorBoundary>
      <HeadThrower />
      <template #fallback="{ error }">
        <p>Caught: {{ message(error) }}</p>
      </template>
    </ErrorBoundary>
    <Link to="/about">About</Link>
  </main>
</template>
