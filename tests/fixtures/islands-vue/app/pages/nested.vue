<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Panel from "../islands/Panel.vue"
</script>

<template>
  <Island :component="Panel" />
</template>
