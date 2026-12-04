<script lang="ts">
export const search = {
  "~standard": {
    version: 1,
    vendor: "conformance",
    validate(input: Record<string, string | string[]>) {
      const page = input.page === undefined ? 1 : Number(input.page)
      return Number.isInteger(page) && page >= 1
        ? { value: { page } }
        : { issues: [{ message: "page must be a positive integer", path: ["page"] }] }
    },
  },
}
</script>

<script setup lang="ts">
import { useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <main>
    <h1>Posts</h1>
    <p>Page: {{ typeof route.search.page }} {{ route.search.page }}</p>
  </main>
</template>
