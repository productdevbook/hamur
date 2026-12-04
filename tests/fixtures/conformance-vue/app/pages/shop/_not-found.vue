<script setup lang="ts">
import { useError } from "@hamur/adapter-vue"

const error = useError()
</script>

<template>
  <h2>{{ `K61 shop not found ${error?.status}` }}</h2>
</template>
