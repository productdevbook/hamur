<script setup lang="ts">
import { onPrehydrate, useHead } from "@hamur/adapter-vue"

useHead({
  htmlAttrs: { class: "c612-light" },
  hydrationSafe: ["class"],
  script: [
    {
      innerHTML: () => {
        document.documentElement.className = "c612-dark"
        document.documentElement.dataset.c612Head = "set"
      },
    },
  ],
})
const id = onPrehydrate((el) => {
  document.documentElement.dataset.c612 = el.tagName.toLowerCase()
})
</script>

<template>
  <main>
    <h1>Prehydrate</h1>
    <section :data-hamur-p="id">
      <p>prehydrate-target</p>
    </section>
  </main>
</template>
