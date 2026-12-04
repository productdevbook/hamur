<script lang="ts">
import k78auth from "../middleware/k78auth.ts"

export const meta = { middleware: [k78auth] }
</script>

<script setup lang="ts">
import { Link } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1>K78 route page</h1>
    <p><Link to="/k78">K78 hub</Link></p>
  </main>
</template>
