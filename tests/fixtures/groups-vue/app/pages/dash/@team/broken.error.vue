<script setup lang="ts">
import { useError } from "@hamur/adapter-vue"

const error = useError()
</script>

<template>
  <p>Team failed {{ error?.status }}</p>
</template>
