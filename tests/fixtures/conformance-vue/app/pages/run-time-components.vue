<script setup lang="ts">
import { computed, h, type FunctionalComponent } from "vue"
import { Link, useRoute } from "@hamur/adapter-vue"
import { MarkdownRenderer } from "@hamur/adapter-vue/markdown"
import { ContentRenderer } from "@hamur/content/vue"
import type { MdRoot } from "hamur/markdown"
import "../assets/run-time-components.css"

const documents: Record<string, MdRoot> = {
  none: ["root", {}],
  next: ["root", {}, ["p", {}, "Next ", ["badge", { color: "green" }, "New"], " document."]],
  first: [
    "root",
    {},
    [
      "alert",
      { type: "info" },
      ["template", { slot: "title" }, ["p", {}, "Heads up"]],
      ["p", {}, "Count ", ["tally", { label: "Tally" }], " here."],
    ],
    ["p", {}, "Unknown ", ["gone", {}, "kept text"], "."],
  ],
}
const own: MdRoot = ["root", {}, ["p", {}, "Own ", ["badge", { color: "red" }, "Mine"], " badge."]]

const OwnBadge: FunctionalComponent = (_, { slots }) => h("em", { "data-own": "" }, slots.default?.())

const route = useRoute()
const value = computed(() => documents[String(route.query.doc ?? "first")]!)
</script>

<template>
  <main>
    <h1>Run-time components</h1>
    <ContentRenderer :value="value" />
    <MarkdownRenderer :value="own" :components="{ badge: OwnBadge }" />
    <Link to="/run-time-components">First document</Link>
    <Link to="/run-time-components?doc=next">Next document</Link>
    <Link to="/about">Runtime about</Link>
  </main>
</template>
