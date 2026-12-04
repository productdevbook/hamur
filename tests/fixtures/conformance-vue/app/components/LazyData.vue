<script setup lang="ts">
import { useFetch } from "@hamur/adapter-vue"

const { data } = useFetch<{ big: string }>("/api/big")
</script>

<template>
  <p>lazy-data: {{ data?.big ?? "none" }}</p>
</template>
