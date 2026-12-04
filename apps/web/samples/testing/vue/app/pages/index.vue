<script setup lang="ts">
import { useHead } from "@hamur/adapter-vue"
import Counter from "../components/Counter.vue"

useHead({ title: "Home" })
</script>

<template>
  <main>
    <h1>Counter</h1>
    <Counter />
  </main>
</template>
