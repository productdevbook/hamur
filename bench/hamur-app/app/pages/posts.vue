<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { posts } from "#server"

export const reads = { list: read(posts) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>Posts</h1>
    <ul>
      <li v-for="post in data.list" :key="post.id">
        <h2>{{ post.title }}</h2>
        <p>{{ post.body }}</p>
      </li>
    </ul>
  </main>
</template>
