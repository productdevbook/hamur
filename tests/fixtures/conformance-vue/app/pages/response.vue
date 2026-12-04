<script setup lang="ts">
import { useResponseHeader } from "@hamur/adapter-vue"

useResponseHeader("x-a").value = "1"
useResponseHeader("set-cookie").value = "c321=1; Path=/"
</script>

<template>
  <main>
    <h1>Response</h1>
  </main>
</template>
