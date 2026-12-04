<script setup lang="ts">
import { Link, useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <main>
    <h1>About</h1>
    <p>Route: {{ route.path }}</p>
    <nav>
      <Link to="/">Home</Link>
    </nav>
  </main>
</template>
