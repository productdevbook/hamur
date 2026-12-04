<script setup lang="ts">
import { Link, useData, useHead, useRoute } from "@hamur/adapter-vue"
import type { Route } from "./+types/[slug]"

const route = useRoute()
const data = useData<Route.Name>()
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
