<script lang="ts">
export const meta = { ssr: "data-only" }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import type { Route } from "./+types/data-only"

const data = useData<Route.Name>()
</script>

<template>
  <main>
    <h1>data-only</h1>
    <ul>
      <li v-for="row in data.rows" :key="row.id">{{ row.label }}</li>
    </ul>
  </main>
</template>
