<script lang="ts">
export const meta = { serverOnly: true }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import { HEAVY } from "../heavy.ts"

const data = useData<{ version: string }>()
const heavy = HEAVY.length
</script>

<template>
  <article :data-heavy="heavy">
    <h1>HAMUR_PAGE_MARKER_595</h1>
    <p>{{ data.version }}</p>
  </article>
</template>
