<script lang="ts">
import type { PageMeta } from "hamur/app"

export const meta = { rules: { stream: true } } satisfies PageMeta
</script>

<script setup lang="ts">
import { Await, useData } from "@hamur/adapter-vue"
import K67Child from "../components/K67Child.vue"

const data = useData<{ child: Promise<string> }>()
</script>

<template>
  <main>
    <h1>K67 stream</h1>
    <Await :resolve="data.child">
      <template #fallback><p id="k67-pending">K67 pending</p></template>
      <template #default="{ value }"><K67Child :text="value" /></template>
    </Await>
  </main>
</template>
