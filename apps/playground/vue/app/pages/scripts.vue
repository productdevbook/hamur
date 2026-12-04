<script setup lang="ts">
import { useScript } from "@hamur/scripts/vue"

const { status } = useScript("/hello.js")
</script>

<template>
  <main>
    <h1>Scripts</h1>
    <p>Script status: {{ status }}</p>
  </main>
</template>
