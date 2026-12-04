<script setup lang="ts">
import { Link, useData, useRoute } from "@hamur/adapter-vue"

const route = useRoute()
const data = useData<{ title: string; at: number }>()
</script>

<template>
  <main>
    <h1>Post {{ route.params.slug }}</h1>
    <p>Route: {{ route.path }}</p>
    <p>Data: {{ data.title }} at {{ data.at }}</p>
    <nav><Link to="/">Home</Link> <Link to="/blog/hello">hello</Link> <Link to="/blog/world">world</Link></nav>
  </main>
</template>
