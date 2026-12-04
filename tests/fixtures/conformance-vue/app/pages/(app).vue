<script lang="ts">
import type { PageMeta } from "hamur/app"
import k78auth from "../middleware/k78auth.ts"

export const meta = { middleware: k78auth } satisfies PageMeta
</script>

<script setup lang="ts">
import { Outlet, useData } from "@hamur/adapter-vue"

const data = useData()
</script>

<template>
  <section>
    <p>K62 group layout</p>
    <p>K62 group data: {{ JSON.stringify(data) }}</p>
    <Outlet />
  </section>
</template>
