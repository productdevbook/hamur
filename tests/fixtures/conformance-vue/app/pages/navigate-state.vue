<script setup lang="ts">
import { Navigate } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1>Navigate state</h1>
    <Navigate to="/navigate-state-target" :state="{ from: 'old' }" />
  </main>
</template>
