<script lang="ts">
import type { PageMeta } from "hamur/app"
import { read } from "@hamur/adapter-vue"

const listRows = () => [
  { id: 1, label: "Visits" },
  { id: 2, label: "Signups" },
]

export const reads = { rows: read(listRows) }

export const meta = { ssr: "data-only" } satisfies PageMeta
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>data-only</h1>
    <ul>
      <li v-for="row in data.rows" :key="row.id">{{ row.label }}</li>
    </ul>
  </main>
</template>
