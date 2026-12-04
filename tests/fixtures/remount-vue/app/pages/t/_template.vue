<script setup lang="ts">
import { ref } from "vue"
import { Outlet } from "@hamur/adapter-vue"

const count = ref(0)
</script>

<template>
  <div>
    <button type="button" @click="count++">Template count {{ count }}</button>
    <Outlet />
  </div>
</template>
