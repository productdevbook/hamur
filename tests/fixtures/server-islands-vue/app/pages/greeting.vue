<script setup lang="ts">
import { ServerIsland } from "@hamur/adapter-vue"
</script>

<template>
  <article>
    <h1>Greeting</h1>
    <ServerIsland name="Greeting" :props="{ who: 'Grace' }">
      <template #fallback><p id="greeting-fallback">Loading the greeting</p></template>
    </ServerIsland>
    <a id="to-home" href="/">Home</a>
  </article>
</template>
