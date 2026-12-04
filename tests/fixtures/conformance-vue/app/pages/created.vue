<script setup lang="ts">
import { createUseFetch } from "@hamur/adapter-vue"

const useApi = createUseFetch({ baseURL: "/api", headers: { "x-k": "1" } })
const { data, pending } = useApi<{ xk: string | null }>("/xk")
</script>

<template>
  <main>
    <h1>Created</h1>
    <p>Created: {{ data?.xk ?? "loading" }} pending={{ pending }}</p>
  </main>
</template>
