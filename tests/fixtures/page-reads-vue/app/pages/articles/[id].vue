<script lang="ts">
import { param, read, searchParam } from "@hamur/adapter-vue"
import { getPost } from "#server"

export const meta = { layout: "section" }

export const reads = { post: read(getPost, { id: param("id"), view: searchParam("view") }) }
</script>

<script setup lang="ts">
import { Link, useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>{{ data.post.title }}</h1>
    <p>View: {{ data.post.view }}</p>
    <Link to="/articles/two">Next</Link>
    <Link to="/articles/two?view=full">Full</Link>
    <Link to="/articles/gone">Gone</Link>
    <Link to="/articles/away">Away</Link>
  </main>
</template>
