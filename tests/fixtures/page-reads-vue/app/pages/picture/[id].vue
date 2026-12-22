<script lang="ts">
import { param, read } from "@hamur/adapter-vue"
import { getPost } from "#server"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: param("id") }) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>{{ data.post.title }}</h1>
  </main>
</template>
