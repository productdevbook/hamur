<script setup lang="ts">
import { ref } from "vue"

const count = ref(0)
</script>

<template>
  <main>
    <h1>Benchmark app</h1>
    <p>A small Vue app with an index page, a data page and a layout.</p>
    <button type="button" @click="count++">Count {{ count }}</button>
  </main>
</template>
