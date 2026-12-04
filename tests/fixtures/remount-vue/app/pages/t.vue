<script setup lang="ts">
import { ref } from "vue"
import { Outlet } from "@hamur/adapter-vue"

const count = ref(0)
</script>

<template>
  <section>
    <button type="button" @click="count++">Layout count {{ count }}</button>
    <Outlet />
  </section>
</template>
