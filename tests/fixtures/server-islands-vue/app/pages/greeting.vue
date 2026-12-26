<script setup lang="ts">
import { ServerIsland } from "@hamur/adapter-vue"
import { ref } from "vue"
const who = ref("Grace")
</script>

<template>
  <article>
    <h1>Greeting</h1>
    <button @click="who = 'Ada'">Change greeting</button>
    <p v-if="who === 'Ada'">Selected {{ who }}</p>
    <ServerIsland name="Greeting" :props="{ who }">
      <template #fallback><p id="greeting-fallback">Loading the greeting</p></template>
    </ServerIsland>
    <a id="to-home" href="/">Home</a>
  </article>
</template>
