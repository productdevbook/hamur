<script setup lang="ts">
import { defineComponent } from "vue"
import { ErrorBoundary, Link } from "@hamur/adapter-vue"

const Thrower = defineComponent({
  setup() {
    return (): never => {
      throw new Error("Thrown during render")
    }
  },
})
</script>

<template>
  <main>
    <h1>Boundary</h1>
    <ErrorBoundary>
      <Thrower />
      <template #fallback="{ error }">
        <p>Caught: {{ error instanceof Error ? error.message : String(error) }}</p>
      </template>
    </ErrorBoundary>
    <nav>
      <Link to="/">Home</Link>
    </nav>
  </main>
</template>
