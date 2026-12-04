<script setup lang="ts">
import { defineComponent, h, ref } from "vue"
import { createError, showError } from "hamur/app"
import { ErrorBoundary, Link } from "@hamur/adapter-vue"

const Bomb = defineComponent({
  setup() {
    const armed = ref(false)
    return () => {
      if (armed.value) throw new Error("Bomb exploded")
      return h("button", { type: "button", onClick: () => (armed.value = true) }, "Explode")
    }
  },
})
</script>

<template>
  <main>
    <h1>Errors</h1>
    <ErrorBoundary>
      <Bomb />
      <template #fallback="{ error, reset }">
        <div>
          <p>Caught: {{ error instanceof Error ? error.message : String(error) }}</p>
          <button type="button" @click="reset">Reset</button>
        </div>
      </template>
    </ErrorBoundary>
    <button type="button" @click="showError(createError({ status: 418, message: 'Teapot' }))">Show error</button>
    <nav><Link to="/">Home</Link> <Link :to="'/missing' as string">Missing page</Link></nav>
  </main>
</template>
