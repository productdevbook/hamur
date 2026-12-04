<script setup lang="ts">
import { ClientFallback } from "@hamur/adapter-vue"
import ServerThrower from "../components/ServerThrower.vue"
</script>

<template>
  <main>
    <h1>Client fallback</h1>
    <ClientFallback>
      <ServerThrower />
      <template #fallback><p>ssr-fallback</p></template>
    </ClientFallback>
  </main>
</template>
