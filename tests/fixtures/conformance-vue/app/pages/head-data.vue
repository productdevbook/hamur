<script setup lang="ts">
import { useFetch, useHead, useSeoMeta } from "@hamur/adapter-vue"

const { data } = useFetch<number>("/api/n")
useHead(() => ({ title: `Data ${data.value ?? "none"}` }))
useSeoMeta(() => ({ description: `seo-${data.value ?? "none"}` }))
</script>

<template>
  <main>
    <p>Head data: {{ data ?? "none" }}</p>
  </main>
</template>
