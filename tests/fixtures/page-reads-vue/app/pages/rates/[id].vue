<script lang="ts">
import { param, read } from "@hamur/adapter-vue"
import { getRate } from "#server"

export const meta = { layout: false }

export const reads = { rate: read(getRate, { id: param("id") }) }
</script>

<script setup lang="ts">
import { useData, useHead, useResponseHeader } from "@hamur/adapter-vue"

const data = useData(reads)
useHead(() => ({ title: data.value.rate.title }))
useResponseHeader("cache-control").value = `public, max-age=${data.value.rate.maxAge}`
</script>

<template>
  <main>
    <h1>{{ data.rate.title }}</h1>
  </main>
</template>
