<script setup lang="ts">
import { useError } from "@hamur/adapter-vue"

const error = useError()
</script>

<template>
  <h2>{{ `Shop not found ${error?.status}` }}</h2>
</template>
