<script setup lang="ts">
import { useAsyncData, useLazyAsyncData, useState } from "@hamur/adapter-vue"

const thrown = (call: () => unknown): string => {
  try {
    call()
    return ""
  } catch (error) {
    return (error as Error).message
  }
}

// @ts-expect-error useState takes a key first
const state = thrown(() => useState(() => 1))
// @ts-expect-error a plain function needs a key first
const data = thrown(() => useAsyncData(async () => 1))
// @ts-expect-error a plain function needs a key first
const lazy = thrown(() => useLazyAsyncData(async () => 1))
</script>

<template>
  <main>
    <p id="state">{{ state }}</p>
    <p id="data">{{ data }}</p>
    <p id="lazy">{{ lazy }}</p>
  </main>
</template>
