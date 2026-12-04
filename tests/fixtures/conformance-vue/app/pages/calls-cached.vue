<script setup lang="ts">
import { $fetch } from "hamur/app"
import { Link, useAsyncData } from "@hamur/adapter-vue"

const { data } = useAsyncData("cached-count", () => $fetch<{ calls: number }>("/api/count"), {
  getCachedData: (key, app) => app.asyncData.get<{ calls: number }>(key)?.data,
})
</script>

<template>
  <main>
    <h1>Calls cached</h1>
    <p>Calls: {{ data?.calls ?? "loading" }}</p>
    <Link to="/about">About</Link>
  </main>
</template>
