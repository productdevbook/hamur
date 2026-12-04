<script setup lang="ts">
import { Link, useFetch } from "@hamur/adapter-vue"

const { data } = useFetch<{ value: string }>("/api/async")
</script>

<template>
  <main>
    <h1>Async: {{ data?.value ?? "loading" }}</h1>
    <nav>
      <Link to="/">Home</Link>
    </nav>
  </main>
</template>
