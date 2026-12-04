<script lang="ts">
export const meta = { layout: "counter" }
</script>

<script setup lang="ts">
import { Link } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1>Quick page</h1>
    <Link to="/slow">Slow</Link>
    <Link to="/brisk">Brisk</Link>
  </main>
</template>
