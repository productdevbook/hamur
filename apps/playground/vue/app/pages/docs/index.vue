<script setup lang="ts">
import { Link, useData } from "@hamur/adapter-vue"

const data = useData<{ pages: Array<{ title: string; path: string }> }>()
</script>

<template>
  <main>
    <h1>Content</h1>
    <ul>
      <li v-for="page in data.pages" :key="page.path">
        <Link :to="page.path">{{ page.title }}</Link>
      </li>
    </ul>
  </main>
</template>
