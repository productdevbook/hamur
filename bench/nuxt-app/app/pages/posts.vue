<script setup lang="ts">
const { data: posts } = await useFetch<{ id: number; title: string; body: string }[]>("/api/posts")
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
