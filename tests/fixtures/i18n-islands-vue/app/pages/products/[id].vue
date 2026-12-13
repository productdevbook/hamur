<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Greeting from "../../islands/Greeting.vue"
</script>

<template>
  <main>
    <Island :component="Greeting" />
  </main>
</template>
