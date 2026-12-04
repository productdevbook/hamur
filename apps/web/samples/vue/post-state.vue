<script setup lang="ts">
import { useData, useHead, useState } from "@hamur/adapter-vue"

const data = useData<{ title: string }>()
const likes = useState("likes", 0)
useHead(() => ({ title: data.value.title }))
</script>

<template>
  <article>
    <h1>{{ data.title }}</h1>
    <button type="button" @click="likes++">{{ likes }} likes</button>
  </article>
</template>
