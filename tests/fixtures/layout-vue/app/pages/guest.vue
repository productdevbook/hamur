<script lang="ts">
import guest from "../middleware/guest.ts"

export const meta = { middleware: [guest] }
</script>

<script setup lang="ts">
import { Link, useLayout } from "@hamur/adapter-vue"

const layout = useLayout()
</script>

<template>
  <main>
    <h1>Guest page</h1>
    <p>Layout {{ String(layout.name) }}</p>
    <Link to="/">Home</Link>
  </main>
</template>
