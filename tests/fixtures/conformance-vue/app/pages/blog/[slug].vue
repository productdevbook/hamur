<script setup lang="ts">
import { Link, useData, useFetch } from "@hamur/adapter-vue"

const data = useData<{ post: string }>()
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
