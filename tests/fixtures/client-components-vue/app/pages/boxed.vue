<script setup lang="ts">
import { ClientOnly } from "@hamur/adapter-vue"
import ClientMap from "../components/Map.client.vue"
</script>

<template>
  <main>
    <h1>Boxed</h1>
    <ClientOnly>
      <ClientMap />
      <template #fallback><p>map-fallback</p></template>
    </ClientOnly>
  </main>
</template>
