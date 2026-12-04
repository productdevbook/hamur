<script setup lang="ts">
import { useHead } from "@hamur/adapter-vue"

defineProps<{ text: string }>()
useHead({ meta: [{ name: "k67-child", content: "set" }] })
</script>

<template>
  <p id="k67-child">{{ text }}</p>
</template>
