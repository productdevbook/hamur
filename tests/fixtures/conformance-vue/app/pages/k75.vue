<script setup lang="ts">
import { useAsyncData } from "@hamur/adapter-vue"
import { k75Hello } from "#server"

const { data, refresh } = useAsyncData(k75Hello, { name: "world" })
</script>

<template>
  <main>
    <h1>K75</h1>
    <p>Hello: {{ data?.hello ?? "loading" }}</p>
    <button type="button" @click="refresh()">Refresh</button>
  </main>
</template>
