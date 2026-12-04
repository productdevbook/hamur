<script setup lang="ts">
import type { HeroProps } from "./Hero.props.ts"

defineProps<HeroProps>()
</script>

<template>
  <h1>{{ title }}</h1>
</template>
