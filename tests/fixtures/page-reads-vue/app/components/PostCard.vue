<script setup lang="ts">
import { Link } from "@hamur/adapter-vue"

defineProps<{ post: { title: string; view: string } }>()
</script>

<template>
  <main>
    <h1>{{ post.title }}</h1>
    <p>View: {{ post.view }}</p>
    <Link to="/cards/second">Second card</Link>
  </main>
</template>
