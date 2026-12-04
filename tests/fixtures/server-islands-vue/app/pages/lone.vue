<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { ServerIsland } from "@hamur/adapter-vue"
</script>

<template>
  <article>
    <h1>Lone</h1>
    <ServerIsland name="User">
      <template #fallback><p id="user-fallback">Loading the user</p></template>
    </ServerIsland>
  </article>
</template>
