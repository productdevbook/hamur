<script setup lang="ts">
import { HEAVY } from "../heavy.ts"

defineProps<{ code: string; lang?: string }>()
const heavy = HEAVY.length
</script>

<template>
  <pre :data-lang="lang" :data-heavy="heavy"><code>{{ code }}</code></pre>
</template>
