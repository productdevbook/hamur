<script setup lang="ts">
import { Link } from "@hamur/adapter-vue"

const { href = "#" } = defineProps<{ href?: string }>()
</script>

<template>
  <Link v-if="href.startsWith('/')" :to="href" data-prose-a=""><slot /></Link>
  <a v-else :href="href" data-prose-a=""><slot /></a>
</template>
