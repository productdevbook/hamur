<script setup lang="ts">
import { useError } from "@hamur/adapter-vue"

const error = useError()
</script>

<template>
  <h2>{{ `Docs not found ${error?.status}` }}</h2>
</template>
