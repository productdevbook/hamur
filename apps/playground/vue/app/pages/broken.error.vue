<script setup lang="ts">
import { clearError, useError } from "@hamur/adapter-vue"

const error = useError()
</script>

<template>
  <main>
    <h1>{{ `Route boundary ${error?.status}` }}</h1>
    <p>{{ error?.message }}</p>
    <button type="button" @click="clearError({ redirect: '/' })">Leave</button>
  </main>
</template>
