<script setup lang="ts">
import { ContentRenderer } from "@hamur/content/vue"
import type { MdRoot } from "hamur/markdown"

const body: MdRoot = [
  "root",
  {},
  ["h2", { id: "intro" }, "Intro"],
  ["p", {}, "See ", ["a", { href: "/about" }, "Content about"], " and ", ["strong", {}, "bold"], "."],
  ["pre", { language: "ts", filename: "a.ts", highlights: [1, 3] }, ["code", {}, "let a = 1;"]],
]
</script>

<template>
  <main>
    <h1>Content renderer</h1>
    <ContentRenderer :value="body" />
  </main>
</template>
