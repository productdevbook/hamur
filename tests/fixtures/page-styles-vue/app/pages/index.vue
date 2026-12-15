<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Card from "../components/Card.vue"
import Counter from "../islands/Counter.vue"
import "../styles/page.css"
</script>

<template>
  <main>
    <h1 class="lead">Home HAMUR_ISLAND_PAGE_MARKER</h1>
    <Card id="page-card" />
    <Island :component="Counter" :props="{}" />
  </main>
</template>

<style scoped>
.lead {
  text-indent: 19px;
}
</style>
