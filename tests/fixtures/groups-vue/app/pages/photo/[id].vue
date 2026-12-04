<script setup lang="ts">
import { useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <h1>Photo {{ route.params.id }}</h1>
</template>
