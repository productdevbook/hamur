<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Own from "../islands/Own.vue"
</script>

<template>
  <main>
    <h1>Mine</h1>
    <Island :component="Own" :props="{ start: 1 }" :on="'only'">
      <template #fallback>
        <p id="own-fallback">Loading own</p>
      </template>
    </Island>
  </main>
</template>
