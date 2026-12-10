<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import BrowserBroken from "../islands/BrowserBroken.vue"
import Counter from "../islands/Counter.vue"
</script>

<template>
  <main>
    <h1>Failing</h1>
    <Island :component="Counter" :props="{ start: 1, label: 'Vue' }" />
    <Island :component="BrowserBroken" :props="{}" />
  </main>
</template>
