<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Counter from "../islands/Counter.vue"

const props = { start: 0, label: "x", onClick: () => {} }
</script>

<template>
  <Island :component="Counter" :props="props" />
</template>
