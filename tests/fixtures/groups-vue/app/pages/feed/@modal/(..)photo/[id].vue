<script setup lang="ts">
import { useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <div id="photo-modal">Photo modal {{ route.params.id }}</div>
</template>
