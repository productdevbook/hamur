<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const posts = useData<{ id: number; title: string; body: string }[]>()
</script>

<template>
  <main>
    <h1>Posts</h1>
    <ul>
      <li v-for="post in posts" :key="post.id">
        <h2>{{ post.title }}</h2>
        <p>{{ post.body }}</p>
      </li>
    </ul>
  </main>
</template>
