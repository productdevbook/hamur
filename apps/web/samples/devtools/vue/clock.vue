<script setup lang="ts">
import { useHydrated } from "@hamur/adapter-vue"

const hydrated = useHydrated()
</script>

<template>
  <p>{{ hydrated ? new Date().toLocaleTimeString() : "--:--" }}</p>
</template>
