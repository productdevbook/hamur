<script setup lang="ts">
import { ClientOnly, DevOnly } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1>Client parts</h1>
    <ClientOnly>
      <p>client-children</p>
      <template #fallback><p>client-fallback</p></template>
    </ClientOnly>
    <DevOnly>
      <p>DEVONLY_MARKER_C610</p>
      <template #fallback><p>dev-fallback</p></template>
    </DevOnly>
  </main>
</template>
