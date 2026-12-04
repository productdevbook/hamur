<script setup lang="ts">
import { useError } from "@hamur/adapter-vue"

const error = useError()
</script>

<template>
  <h1>{{ `Page not found ${error?.status}` }}</h1>
</template>
