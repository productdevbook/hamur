<script setup lang="ts">
import { useAsyncData } from "@hamur/adapter-vue"
import { k74Greet } from "#server"

const { data } = useAsyncData(k74Greet, { name: "k74" })
</script>

<template>
  <main>
    <h1>K74</h1>
    <p>Greeting: {{ data?.greeting ?? "loading" }}</p>
  </main>
</template>
