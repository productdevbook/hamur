<script lang="ts">
export const meta = { serverOnly: true }
</script>

<script setup lang="ts">
import Card from "../components/Card.vue"
import "../styles/page.css"
</script>

<template>
  <main>
    <h1 class="lead">Terms HAMUR_SERVER_PAGE_MARKER</h1>
    <Card id="page-card" />
  </main>
</template>

<style scoped>
.lead {
  text-indent: 19px;
}
</style>
