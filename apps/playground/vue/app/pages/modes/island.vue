<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Counter from "../../islands/Counter.vue"
</script>

<template>
  <article>
    <h1>Island page</h1>
    <Island :component="Counter" :props="{ start: 2 }" on="visible" />
  </article>
</template>
