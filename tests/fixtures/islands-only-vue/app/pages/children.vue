<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Children from "#app/islands/svelte/Children"
</script>

<template>
  <main>
    <h1>With a child</h1>
    <Island :component="Children" :props="{ start: 1 }" on="only"><p>child</p></Island>
  </main>
</template>
