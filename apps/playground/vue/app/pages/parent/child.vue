<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData<{ child: string }>()
</script>

<template>
  <p>Child data: {{ data.child }}</p>
</template>
