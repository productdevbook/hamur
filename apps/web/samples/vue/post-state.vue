<script lang="ts">
import { param, read } from "@hamur/adapter-vue"
import { getPost } from "#server"

export const reads = { post: read(getPost, { slug: param("slug") }) }
</script>

<script setup lang="ts">
import { useData, useHead, useState } from "@hamur/adapter-vue"

const data = useData(reads)
const likes = useState("likes", 0)
useHead(() => ({ title: data.value.post.title }))
</script>

<template>
  <article>
    <h1>{{ data.post.title }}</h1>
    <button type="button" @click="likes++">{{ likes }} likes</button>
  </article>
</template>
