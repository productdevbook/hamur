<script setup lang="ts">
import { computed } from "vue"
import { isHamurError } from "hamur/app"
import { useFetch } from "@hamur/adapter-vue"

const { error } = useFetch("/api/k45")
const line = computed(() => {
  const failure = error.value as { status?: number; message?: string; data?: { reason?: string } } | undefined
  return failure
    ? `Err: ${failure.status} ${failure.message} | ${failure.data?.reason} | ${isHamurError(failure)}`
    : "Err: none"
})
</script>

<template>
  <main>
    <h1>Async 404</h1>
    <p>{{ line }}</p>
  </main>
</template>
