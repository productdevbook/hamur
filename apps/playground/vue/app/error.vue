<script setup lang="ts">
import { clearError, useError } from "@hamur/adapter-vue"

const error = useError()
</script>

<template>
  <main>
    <h1>{{ error?.status }} {{ error?.message }}</h1>
    <button type="button" @click="clearError({ redirect: '/' })">Back home</button>
  </main>
</template>
