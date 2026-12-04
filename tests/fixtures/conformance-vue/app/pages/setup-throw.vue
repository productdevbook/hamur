<script setup lang="ts">
import { createError } from "hamur/app"

throw createError({ status: 418, message: "setup teapot" })
</script>

<template>
  <main>
    <h1>Setup throw</h1>
  </main>
</template>
