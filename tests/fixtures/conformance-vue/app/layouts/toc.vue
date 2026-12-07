<script setup lang="ts">
import { useMarkdownPage } from "@hamur/adapter-vue"

const page = useMarkdownPage()
</script>

<template>
  <div>
    <header>Toc layout</header>
    <p>Frontmatter title: {{ page?.frontmatter.title }}</p>
    <p>Toc: {{ page?.toc.map((link) => link.text).join("|") }}</p>
    <slot />
  </div>
</template>
