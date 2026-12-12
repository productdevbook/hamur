<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Shown from "#app/islands/svelte/Shown"
</script>

<template>
  <main>
    <h1>Visible</h1>
    <Island :component="Shown" :props="{ start: 1 }" on="visible" />
  </main>
</template>
