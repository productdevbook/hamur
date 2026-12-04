<script setup lang="ts">
import { Link, useData } from "@hamur/adapter-vue"

const data = useData()
</script>

<template>
  <main>
    <h1>K78 load redirect page</h1>
    <p>Data: {{ JSON.stringify(data) }}</p>
    <p><Link to="/k78">K78 hub</Link></p>
  </main>
</template>
