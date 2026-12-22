<script lang="ts">
import { k78Whoami } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { user: read(k78Whoami) }
</script>

<script setup lang="ts">
import { Link, useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>K78 load page</h1>
    <p>Data: {{ JSON.stringify(data) }}</p>
    <p><Link to="/k78">K78 hub</Link></p>
  </main>
</template>
