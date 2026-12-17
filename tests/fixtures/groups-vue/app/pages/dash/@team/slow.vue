<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData<{ note: string }>()
</script>

<template>
  <p>Team Slow {{ data?.note }}</p>
</template>
