<script lang="ts">
import type { PageMeta } from "hamur/app"
import k78auth from "../middleware/k78auth.ts"
import { loadK62App } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { k62App: read(loadK62App) }

export const meta = { middleware: k78auth } satisfies PageMeta
</script>

<script setup lang="ts">
import { Outlet, useData } from "@hamur/adapter-vue"
import { computed } from "vue"

const loaded = useData(reads)
const data = computed(() => loaded.value.k62App)
</script>

<template>
  <section>
    <p>K62 group layout</p>
    <p>K62 group data: {{ JSON.stringify(data) }}</p>
    <Outlet />
  </section>
</template>
