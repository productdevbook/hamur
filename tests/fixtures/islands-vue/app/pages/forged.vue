<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Counter from "../islands/Counter.vue"
import { FORGED, GUESSED } from "../forged.ts"
</script>

<template>
  <article>
    <p id="forged-text">{{ FORGED }}</p>
    <p id="forged-attribute" :title="FORGED">forged attribute</p>
    <p id="guessed">{{ GUESSED }}</p>
    <Island :component="Counter" :props="{ start: 3, label: 'Forged' }" />
  </article>
</template>
