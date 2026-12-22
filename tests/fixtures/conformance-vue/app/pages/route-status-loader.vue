<script lang="ts">
import { loadRouteStatusLoader } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { routeStatusLoader: read(loadRouteStatusLoader) }
</script>

<script setup lang="ts">
import { useRoute, useRouter } from "@hamur/adapter-vue"

const route = useRoute()
const router = useRouter()
</script>

<template>
  <main>
    <h1>Route status loader</h1>
    <p>Route status: {{ route.status }} mode: {{ route.renderMode }} error: {{ route.error?.status ?? "none" }}</p>
    <button @click="router.navigate('/boom')">Go boom</button>
    <button @click="router.navigate('/route-status-loader')">Go teapot</button>
  </main>
</template>
