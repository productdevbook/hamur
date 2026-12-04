<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Broken from "../../islands/Broken.vue"
</script>

<template>
  <article>
    <h1>Island page ok</h1>
    <Island :component="Broken" :props="{ label: 'broken' }" />
  </article>
</template>
