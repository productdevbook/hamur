<script setup lang="ts">
import { defineLazyHydrationComponent } from "@hamur/adapter-vue"

const Data = defineLazyHydrationComponent("visible", () => import("../components/LazyData.vue"))
</script>

<template>
  <main>
    <h1>Lazy data visible</h1>
    <Data />
  </main>
</template>
