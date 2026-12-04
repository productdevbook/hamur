<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Counter from "../islands/Counter.vue"
</script>

<template>
  <Island :component="Counter" :props="{ start: 0, label: 'x' }" on="hover" />
</template>
