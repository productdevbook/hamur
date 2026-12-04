<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData<{ note: string }>()
</script>

<template>
  <p>Team A {{ data?.note }}</p>
</template>
