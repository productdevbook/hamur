<script lang="ts">
import { read, searchParam } from "@hamur/adapter-vue"
import type { PageMeta } from "hamur/app"
import { loadStreamChild } from "#server"

export const meta = { rules: { stream: true } } satisfies PageMeta

export const reads = {
  child: read(loadStreamChild, { hold: searchParam("hold"), release: searchParam("release") }, { lazy: true }),
}
</script>

<script setup lang="ts">
import { Await, useData } from "@hamur/adapter-vue"
import K67Child from "../components/K67Child.vue"

const data = useData(reads)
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
