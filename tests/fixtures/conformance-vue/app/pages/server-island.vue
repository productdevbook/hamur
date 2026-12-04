<script setup lang="ts">
import { ServerIsland } from "@hamur/adapter-vue"
</script>

<template>
  <article>
    <h1>K70 server island</h1>
    <ServerIsland name="User" :props="{ id: 1 }">
      <template #fallback><p id="k70-user-fallback">K70 user loading</p></template>
    </ServerIsland>
  </article>
</template>
