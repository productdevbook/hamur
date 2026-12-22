<script lang="ts">
import { param, read, searchParam } from "@hamur/adapter-vue"
import { getPost, getVisit, listComments } from "#server"

export const meta = { layout: "section", rules: { stream: true } }

export const reads = {
  post: read(getPost, { id: param("id"), view: searchParam("view") }),
  visit: read(getVisit),
  comments: read(listComments, { id: param("id") }, { lazy: true }),
}

let renders = 0
</script>

<script setup lang="ts">
import { Await, useData, useHead, useResponseHeader } from "@hamur/adapter-vue"
import { reads as sectionReads } from "../../layouts/section.vue"

const data = useData(reads)
const section = useData(sectionReads)
useHead(() => ({ title: data.value.post.title }))
useResponseHeader("x-renders").value = String(++renders)
</script>

<template>
  <main>
    <h1>{{ data.post.title }}</h1>
    <p>View: {{ data.post.view }}, visit {{ data.visit.run }}</p>
    <p>Above: {{ section.post.name }}</p>
    <Await :resolve="data.comments">
      <template #fallback><p>Comments on their way</p></template>
      <template #default="{ value }"
        ><p>{{ value.join() }}</p></template
      >
    </Await>
  </main>
</template>
