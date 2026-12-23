<script lang="ts">
import { param, read } from "@hamur/adapter-vue"

function readPost({ slug }: { slug: string }) {
  return { title: `Post ${slug}` }
}

export const reads = { post: read(readPost, { slug: param("slug") }) }
</script>

<script setup lang="ts">
import { Link, useData, useHead, useServerSeoMeta } from "@hamur/adapter-vue"

const data = useData(reads)
useHead(() => ({ title: data.value.post.title }))
useServerSeoMeta(() => ({ ogTitle: `srv-og-${data.value.post.title}` }))
</script>

<template>
  <main>
    <h1>{{ data.post.title }}</h1>
    <Link to="/blog/a">Post a</Link>
    <Link to="/blog/b">Post b</Link>
  </main>
</template>
