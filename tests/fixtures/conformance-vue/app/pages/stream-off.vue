<script lang="ts">
import { loadStreamOffChild } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { child: read(loadStreamOffChild, undefined, { lazy: true }) }
</script>

<script setup lang="ts">
import { Await, useData } from "@hamur/adapter-vue"
import K67Child from "../components/K67Child.vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>K67 stream off</h1>
    <Await :resolve="data.child">
      <template #fallback><p id="k67-pending">K67 pending</p></template>
      <template #default="{ value }"><K67Child :text="value" /></template>
    </Await>
  </main>
</template>
