<script setup lang="ts">
import { createError } from "hamur/app"

await Promise.resolve()
throw createError({ status: 418, message: "setup teapot" })
</script>

<template>
  <main>
    <h1>Setup await</h1>
  </main>
</template>
