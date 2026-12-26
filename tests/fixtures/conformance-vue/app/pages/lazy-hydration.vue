<script setup lang="ts">
import { ref } from "vue"
import { defineLazyHydrationComponent } from "@hamur/adapter-vue"

const Counter = defineLazyHydrationComponent("interaction", () => import("../components/LazyCounter.vue"))
const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever.vue"))
const Empty = defineLazyHydrationComponent("never", async () => {
  if (typeof document !== "undefined") Object.assign(globalThis, { __lazyEmptyLoaded: true })
  return import("../components/LazyEmpty.vue")
})
const calls = ref(0)
</script>

<template>
  <main>
    <h1>Lazy hydration</h1>
    <p>hydrated-calls: {{ calls }}</p>
    <Counter :start="2" @hydrated="calls++" />
    <Never />
    <Empty />
  </main>
</template>
