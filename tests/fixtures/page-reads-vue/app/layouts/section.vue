<script lang="ts">
import { param, read } from "@hamur/adapter-vue"
import { getSection, getVisit } from "#server"

export const reads = {
  post: read(getSection, { id: param("id") }),
  visit: read(getVisit),
}
</script>

<script setup lang="ts">
import { Link, useData } from "@hamur/adapter-vue"
import { ref } from "vue"

const data = useData(reads)
const clicks = ref(0)
</script>

<template>
  <div>
    <header>Layout: {{ data.post.name }}, visit {{ data.visit.run }}</header>
    <p>Clicks: {{ clicks }} in {{ data.post.name }}</p>
    <button type="button" @click="clicks++">Add</button>
    <nav><Link to="/">Home</Link></nav>
    <slot />
  </div>
</template>
