<script setup lang="ts">
import { ref } from "vue"
import { defineLazyHydrationComponent } from "@hamur/adapter-vue"

const Counter = defineLazyHydrationComponent("visible", () => import("../components/LazyCounter.vue"))
const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever.vue"))
const Data = defineLazyHydrationComponent("never", () => import("../components/LazyData.vue"))
const calls = ref(0)
</script>

<template>
  <main>
    <h1>K69 lazy</h1>
    <p>hydrated-calls: {{ calls }}</p>
    <div style="height: 3000px"></div>
    <Counter :start="2" @hydrated="calls++" />
    <Never />
    <Data />
  </main>
</template>
