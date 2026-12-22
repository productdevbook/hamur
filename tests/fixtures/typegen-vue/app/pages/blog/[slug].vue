<script lang="ts">
import { param, read } from "@hamur/adapter-vue"
import { loadBlogSlug } from "#server"

export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <h1>{{ data.post.slug }}</h1>
</template>
