<script setup lang="ts">
import { Link, useAsyncData, useHead, useRoute } from "@hamur/adapter-vue"
import { getPost } from "#server"

const route = useRoute()
const { data } = useAsyncData(getPost, () => ({ slug: String(route.params.slug) }))
useHead(() => ({ title: data.value?.title ?? "Post" }))
</script>

<template>
  <main>
    <h1>{{ data?.title }}</h1>
    <p>Slug: {{ route.params.slug }}</p>
    <p>Loaded at {{ data?.loadedAt }}</p>
    <Link to="/">Home</Link>
  </main>
</template>
