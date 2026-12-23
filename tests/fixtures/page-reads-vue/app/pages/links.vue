<script lang="ts">
export const meta = { layout: false }
</script>

<script setup lang="ts">
import { Link } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1>Links</h1>
    <Link to="/posts/late">Post</Link>
    <Link to="/archive/2026?page=2">Archive</Link>
  </main>
</template>
