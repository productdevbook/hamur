<script setup lang="ts">
import { Link } from "@hamur/adapter-vue"
import Card from "../components/Card.vue"
import "../styles/page.css"
</script>

<template>
  <main>
    <h1 class="lead">Full</h1>
    <Card id="page-card" />
    <Link to="/terms">Terms</Link>
  </main>
</template>

<style scoped>
.lead {
  text-indent: 19px;
}
</style>
