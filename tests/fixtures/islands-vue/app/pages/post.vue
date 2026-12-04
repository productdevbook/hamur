<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Counter from "../islands/Counter.vue"
import { PAGE_TEXT } from "../heavy.ts"
</script>

<template>
  <article>
    <h1>{{ PAGE_TEXT }}</h1>
    <Island :component="Counter" :props="{ start: 2, label: 'Likes' }" on="visible" />
  </article>
</template>
