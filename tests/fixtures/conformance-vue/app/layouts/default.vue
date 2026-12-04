<script setup lang="ts">
import { useHead } from "@hamur/adapter-vue"

useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
</script>

<template>
  <div>
    <header>Conformance</header>
    <slot />
  </div>
</template>
