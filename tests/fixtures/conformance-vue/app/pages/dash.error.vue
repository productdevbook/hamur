<script setup lang="ts">
import { clearError, useError } from "@hamur/adapter-vue"

const error = useError()
</script>

<template>
  <div>
    <h2>{{ `K61 dash boundary ${error?.status}` }}</h2>
    <button type="button" @click="clearError()">K61 retry</button>
  </div>
</template>
