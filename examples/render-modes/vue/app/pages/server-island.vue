<script setup lang="ts">
import { ServerIsland } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1>Server island</h1>
    <ServerIsland name="Cart">
      <template #fallback><p>Loading your cart</p></template>
    </ServerIsland>
  </main>
</template>
