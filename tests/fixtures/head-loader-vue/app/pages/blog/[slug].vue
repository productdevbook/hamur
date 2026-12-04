<script setup lang="ts">
import { Link, useData, useServerSeoMeta } from "@hamur/adapter-vue"

const data = useData<{ title: string }>()
useServerSeoMeta(() => ({ ogTitle: `srv-og-${data.value.title}` }))
</script>

<template>
  <main>
    <h1>{{ data.title }}</h1>
    <Link to="/blog/a">Post a</Link>
    <Link to="/blog/b">Post b</Link>
  </main>
</template>
