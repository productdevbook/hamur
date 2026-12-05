<script setup lang="ts">
import { useFetch } from "@hamur/adapter-vue"

const { data } = await useFetch<string[]>("/api/notifications")
</script>

<template>
  <ul>
    <li v-for="notification in data" :key="notification">{{ notification }}</li>
  </ul>
</template>
