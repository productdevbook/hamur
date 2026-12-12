<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Only from "#app/islands/svelte/Only"
</script>

<template>
  <main>
    <h1>In the browser</h1>
    <Island :component="Only" :props="{ start: 1 }" on="only">
      <template #fallback>
        <p id="only-svelte-fallback">Loading svelte</p>
      </template>
    </Island>
  </main>
</template>
