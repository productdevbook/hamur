<script setup lang="ts">
import { inject } from "vue"
import { useApp, useNavigation, useRoute, useRuntimeConfig } from "@hamur/adapter-vue"

const runtime = useRuntimeConfig()
const navigation = useNavigation()
const app = useApp()
const route = useRoute()
const vuePlugin = inject("vuePlugin")
</script>

<template>
  <main>
    <p>Runtime config: {{ runtime.public.site }}</p>
    <p>Base URL: {{ runtime.app.baseURL }}</p>
    <p>Theme: {{ runtime.public.theme }}</p>
    <p>Navigation: {{ navigation.state }}</p>
    <p>App site: {{ app.config.public.site }}</p>
    <p>Adapter hook: {{ app.state.get("adapterHook") }}</p>
    <p>Vue plugin: {{ vuePlugin }}</p>
    <p>Full path: {{ route.fullPath }}</p>
    <p>Matched: {{ route.matched.map((match) => `${match.name}:${match.path}`).join(",") }}</p>
    <pre>{{ JSON.stringify(route.matched) }}</pre>
  </main>
</template>
