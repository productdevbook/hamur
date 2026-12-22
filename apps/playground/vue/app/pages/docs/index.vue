<script lang="ts">
import { queryCollection } from "@hamur/content/query"
import { read } from "@hamur/adapter-vue"

const listDocs = () => queryCollection<{ title: string; path: string }>("docs").select("title", "path").all()

export const reads = { pages: read(listDocs) }
</script>

<script setup lang="ts">
import { Link, useData } from "@hamur/adapter-vue"

const data = useData(reads)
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
