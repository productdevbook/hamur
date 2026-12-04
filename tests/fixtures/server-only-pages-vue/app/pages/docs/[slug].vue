<script lang="ts">
export const meta = { serverOnly: true }
</script>

<script setup lang="ts">
import { useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <h1>Doc {{ route.params.slug }}</h1>
</template>
