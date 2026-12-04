<script setup lang="ts">
import { useHydrated } from "@hamur/adapter-vue"

const hydrated = useHydrated()
</script>

<template>
  <main>
    <h1>Hydrated</h1>
    <button :disabled="!hydrated">Ready</button>
  </main>
</template>
