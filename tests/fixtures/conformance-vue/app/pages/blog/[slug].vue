<script lang="ts">
import { param, read } from "@hamur/adapter-vue"
import { loadBlogSlug } from "#server"

export const reads = { blogSlug: read(loadBlogSlug, { slug: param("slug") }) }
</script>

<script setup lang="ts">
import { computed } from "vue"
import { Link, useData, useFetch } from "@hamur/adapter-vue"

const loaded = useData(reads)
const data = computed(() => loaded.value.blogSlug)
const { data: echo } = useFetch<{ echo: string }>(() => `/api/echo/${data.value.post}`)
</script>

<template>
  <main>
    <h1>Post: {{ data.post }}</h1>
    <p>Echo: {{ echo?.echo ?? "loading" }}</p>
    <Link to="/blog/b">Blog b</Link>
    <Link :to="{ name: 'blog-slug', params: { slug: 'c' } }">Blog c</Link>
  </main>
</template>
