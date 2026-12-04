<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { PAGE_TEXT } from "../heavy.ts"
</script>

<template>
  <h1>{{ `${PAGE_TEXT} still` }}</h1>
</template>
