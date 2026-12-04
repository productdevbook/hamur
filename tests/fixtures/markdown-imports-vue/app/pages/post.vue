<script setup lang="ts">
import post, { frontmatter, headings, html } from "../content/post.md"
</script>

<template>
  <main>
    <h1>Imported</h1>
    <p id="title">{{ frontmatter.title }}</p>
    <p id="count">{{ headings.length }}</p>
    <p id="default-count">{{ post.headings.length }}</p>
    <div id="post" v-html="html"></div>
  </main>
</template>
