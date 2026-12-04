<script setup lang="ts">
import type { ErrorPageProps } from "hamur/app"
import { codeURL } from "./error-code.ts"
import Link from "./Link.vue"

defineProps<{ error: ErrorPageProps }>()
</script>

<template>
  <main style="font-family: system-ui, sans-serif; text-align: center; padding: 4rem 1rem">
    <h1 style="font-size: 4rem; margin: 0">{{ String(error.status) }}</h1>
    <p>{{ error.message }}</p>
    <p v-if="codeURL && error.code">
      <a :href="codeURL(error.code)" target="_blank" rel="noopener">{{ error.code }}</a>
    </p>
    <pre v-if="error.stack">{{ error.stack }}</pre>
    <Link to="/">Back home</Link>
  </main>
</template>
