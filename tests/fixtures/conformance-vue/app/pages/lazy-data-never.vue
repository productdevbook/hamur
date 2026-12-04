<script setup lang="ts">
import { defineLazyHydrationComponent } from "@hamur/adapter-vue"

const Data = defineLazyHydrationComponent("never", () => import("../components/LazyData.vue"))
</script>

<template>
  <main>
    <h1>Lazy data never</h1>
    <Data />
  </main>
</template>
