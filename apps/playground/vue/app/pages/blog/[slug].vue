<script lang="ts">
import { loadBlogSlug } from "#server"
import { param, read } from "@hamur/adapter-vue"

export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }
</script>

<script setup lang="ts">
import { Link, useData, useRoute } from "@hamur/adapter-vue"

const route = useRoute()
const data = useData(reads)
</script>

<template>
  <main>
    <h1>Post {{ route.params.slug }}</h1>
    <p>Route: {{ route.path }}</p>
    <p>Data: {{ data.post.title }} at {{ data.post.at }}</p>
    <nav><Link to="/">Home</Link> <Link to="/blog/hello">hello</Link> <Link to="/blog/world">world</Link></nav>
  </main>
</template>
