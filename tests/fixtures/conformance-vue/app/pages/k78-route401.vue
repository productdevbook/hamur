<script lang="ts">
import k78auth401 from "../middleware/k78auth401.ts"

export const meta = { middleware: [k78auth401] }
</script>

<script setup lang="ts">
import { Link } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1>K78 route 401 page</h1>
    <p><Link to="/k78">K78 hub</Link></p>
  </main>
</template>
