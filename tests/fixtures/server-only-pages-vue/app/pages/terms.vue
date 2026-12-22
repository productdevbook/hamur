<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { getTerms } from "../terms.ts"

export const meta = { serverOnly: true }

export const reads = { terms: read(getTerms) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import { HEAVY } from "../heavy.ts"

const data = useData(reads)
const heavy = HEAVY.length
</script>

<template>
  <article :data-heavy="heavy">
    <h1>HAMUR_PAGE_MARKER_595</h1>
    <p>{{ data.terms.version }}</p>
  </article>
</template>
