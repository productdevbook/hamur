<script setup lang="ts">
import { Link, useData, useHead, useRoute } from "@hamur/adapter-vue"

const route = useRoute()
const data = useData<{ title: string; loadedAt: string }>()
useHead(() => ({ title: data.value.title }))
</script>

<template>
  <main>
    <h1>{{ data.title }}</h1>
    <p>Slug: {{ route.params.slug }}</p>
    <p>Loaded at {{ data.loadedAt }}</p>
    <Link to="/">Home</Link>
  </main>
</template>
