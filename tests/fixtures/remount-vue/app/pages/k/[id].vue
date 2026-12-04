<script lang="ts">
export const meta = { key: (route: { params: Record<string, unknown> }) => String(route.params.id) }
</script>

<script setup lang="ts">
import { ref } from "vue"
import { Link, useRoute } from "@hamur/adapter-vue"

const count = ref(0)
const route = useRoute()
</script>

<template>
  <main>
    <h1>Key page {{ route.params.id }}</h1>
    <button type="button" @click="count++">Count {{ count }}</button>
    <nav>
      <Link to="/u/1">Plain 1</Link>
      <Link to="/u/2">Plain 2</Link>
      <Link to="/k/1">Keyed 1</Link>
      <Link to="/k/2">Keyed 2</Link>
      <Link to="/t/a">Template a</Link>
      <Link to="/t/b">Template b</Link>
    </nav>
  </main>
</template>
