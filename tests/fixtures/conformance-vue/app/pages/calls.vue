<script setup lang="ts">
import { Link, useFetch } from "@hamur/adapter-vue"

const { data, status } = useFetch<{ calls: number }>("/api/count")
</script>

<template>
  <main>
    <h1>Calls</h1>
    <p>Calls: {{ data?.calls ?? "loading" }}</p>
    <p>Status: {{ status }}</p>
    <Link to="/about">About</Link>
  </main>
</template>
