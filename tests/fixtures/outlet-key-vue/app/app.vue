<script setup lang="ts">
import { ref } from "vue"
import { Outlet } from "@hamur/adapter-vue"

const key = ref(0)
</script>

<template>
  <div>
    <button type="button" @click="key++">Flip key</button>
    <p>Key {{ key }}</p>
    <Outlet :key="key" />
  </div>
</template>
