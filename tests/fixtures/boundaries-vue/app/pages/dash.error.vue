<script setup lang="ts">
import { clearError, useError } from "@hamur/adapter-vue"

const error = useError()
</script>

<template>
  <div>
    <h2>{{ `Dash boundary ${error?.status}` }}</h2>
    <button type="button" @click="clearError()">Retry</button>
  </div>
</template>
