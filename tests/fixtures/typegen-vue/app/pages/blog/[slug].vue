<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import type { Route } from "./+types/[slug]"

const data = useData<Route.Name>()
</script>

<template>
  <h1>{{ data.slug }}</h1>
</template>
