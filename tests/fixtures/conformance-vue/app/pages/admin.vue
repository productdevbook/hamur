<script lang="ts">
import auth from "../middleware/auth.ts"

export const meta = { middleware: [auth] }
</script>

<script setup lang="ts">
const title = "Admin"
</script>

<template>
  <main>
    <h1>{{ title }}</h1>
  </main>
</template>
