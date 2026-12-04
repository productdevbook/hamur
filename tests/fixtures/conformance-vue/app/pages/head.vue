<script setup lang="ts">
import { useHead } from "@hamur/adapter-vue"

useHead({
  title: "Head",
  titleTemplate: "%s · Conformance",
  meta: [{ name: "description", content: "Conformance head" }],
  htmlAttrs: { lang: "tr" },
})
</script>

<template>
  <main>
    <h1>Head</h1>
  </main>
</template>
