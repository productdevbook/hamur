<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData<{ broken: boolean }>()
if (data.value.broken) throw new Error("render broke")
</script>

<template>
  <h1>Render page ok</h1>
</template>
