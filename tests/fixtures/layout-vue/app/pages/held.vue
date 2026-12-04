<script lang="ts">
import hold from "../middleware/hold.ts"

export const meta = { middleware: [hold] }
</script>

<script setup lang="ts">
import { Link, useLayout } from "@hamur/adapter-vue"

const layout = useLayout()
</script>

<template>
  <main>
    <h1>Held page</h1>
    <p>Layout {{ String(layout.name) }}</p>
    <Link to="/">Home</Link>
  </main>
</template>
