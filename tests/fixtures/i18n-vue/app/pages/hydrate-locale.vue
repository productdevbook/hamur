<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { getLocale } from "#server"

export const reads = { locale: read(getLocale) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>Hydrate locale</h1>
    <p>Locale: {{ data.locale.code }}</p>
  </main>
</template>
