<script setup lang="ts">
import { useError, useHead } from "@hamur/adapter-vue"

useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
const error = useError()
</script>

<template>
  <div>
    <header>Conformance</header>
    <p v-if="error">K61 layout error {{ error.status }}</p>
    <slot />
  </div>
</template>
