<script lang="ts">
export const meta = { layout: "keep" }
</script>

<script setup lang="ts">
import { createError } from "hamur/app"

throw createError({ message: "lay kaboom" })
</script>

<template>
  <main>
    <h1>Lay throw</h1>
  </main>
</template>
