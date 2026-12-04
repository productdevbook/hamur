<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData<{ broken: boolean }>()
if (data.value.broken) throw new Error("K61 render broke")
</script>

<template>
  <h1>K61 render ok</h1>
</template>
