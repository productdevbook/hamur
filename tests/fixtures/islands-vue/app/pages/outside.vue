<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Plain from "../components/Plain.vue"
</script>

<template>
  <Island :component="Plain" />
</template>
