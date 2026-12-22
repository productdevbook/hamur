<script setup lang="ts">
import { computed } from "vue"
import { useHead, useMatches } from "@hamur/adapter-vue"

const matches = useMatches()
const title = computed(() => matches.value.at(-1)?.data?.post.title)
useHead(() => ({ title: title.value }))
</script>

<template>
  <p>Drawing {{ title }}</p>
</template>
