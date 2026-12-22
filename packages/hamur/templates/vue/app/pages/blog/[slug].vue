<script lang="ts">
import { param, read } from "@hamur/adapter-vue"
import { getPost } from "#server"

export const reads = { post: read(getPost, { slug: param("slug") }) }
</script>

<script setup lang="ts">
import { Link, useData, useHead, useRoute } from "@hamur/adapter-vue"

const route = useRoute()
const data = useData(reads)
useHead(() => ({ title: data.value.post.title }))
</script>

<template>
  <main>
    <h1>{{ data.post.title }}</h1>
    <p>Slug: {{ route.params.slug }}</p>
    <p>Loaded at {{ data.post.loadedAt }}</p>
    <Link to="/">Home</Link>
  </main>
</template>
