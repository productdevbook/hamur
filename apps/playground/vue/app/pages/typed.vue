<script lang="ts">
import type { StandardSchemaV1 } from "hamur/server"

export const search: StandardSchemaV1<Record<string, unknown>, { page: number }> = {
  "~standard": {
    version: 1,
    vendor: "playground",
    validate(input) {
      const page = Number((input as Record<string, unknown>).page ?? 1)
      return Number.isInteger(page) && page >= 1
        ? { value: { page } }
        : { issues: [{ message: "page must be a positive integer", path: ["page"] }] }
    },
  },
}
</script>

<script setup lang="ts">
import { Link, useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <main>
    <h1>Typed routes</h1>
    <p>Page: {{ route.name === "typed" ? route.search.page : 0 }}</p>
    <nav>
      <Link to="/typed?page=1">Page 1</Link> <Link to="/typed?page=2">Page 2</Link>
      <Link to="/typed?page=0">Invalid page</Link>
    </nav>
  </main>
</template>
