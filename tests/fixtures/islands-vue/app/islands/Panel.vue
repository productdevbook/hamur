<script setup lang="ts">
import { Island, useRoute } from "@hamur/adapter-vue"
import Counter from "./Counter.vue"

const route = useRoute()
</script>

<template>
  <section>
    <p id="where">{{ `${route.name}|${route.matched.length}|${route.hash}|${Object.keys(route.meta).length}` }}</p>
    <Island :component="Counter" :props="{ start: 5, label: 'Inner' }" />
  </section>
</template>
