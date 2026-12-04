<script lang="ts">
import type { PageMeta } from "hamur/app"
const integer = {
  "~standard": {
    version: 1 as const,
    vendor: "k63",
    validate: (value: unknown) =>
      /^\d+$/.test(String(value)) ? { value: Number(value) } : { issues: [{ message: "not an integer" }] },
  },
}

export const meta = { params: { id: integer } } satisfies PageMeta
</script>

<script setup lang="ts">
import { useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <main>
    <h1>K63 params</h1>
    <p>K63 typed id: {{ typeof route.params.id }} {{ String(route.params.id) }}</p>
  </main>
</template>
