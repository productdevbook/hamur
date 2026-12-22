<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { getMe } from "#server"

export const meta = { layout: false }

export const reads = { me: read(getMe) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>Account of {{ data.me.user }}</h1>
  </main>
</template>
