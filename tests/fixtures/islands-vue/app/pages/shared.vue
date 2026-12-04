<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Counter from "../islands/Counter.vue"
import Shared from "../islands/Shared.vue"
</script>

<template>
  <article>
    <h1>Shared</h1>
    <Island :component="Shared" :props="{ name: 'a' }">
      <p id="slot">HAMUR_ISLAND_SLOT_MARKER_603 children</p>
      <Island :component="Counter" :props="{ start: 7, label: 'Slotted' }" />
    </Island>
    <Island :component="Shared" :props="{ name: 'b' }" />
  </article>
</template>
