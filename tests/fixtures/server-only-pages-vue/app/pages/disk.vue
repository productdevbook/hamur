<script lang="ts">
export const meta = { serverOnly: true }
</script>

<script setup lang="ts">
import { existsSync } from "node:fs"
import "../side-effect.ts"

const found = existsSync(".") ? "found" : "missing"
const side = (globalThis as { hamurSideEffect?: string }).hamurSideEffect
</script>

<template>
  <h1>Disk {{ found }} {{ side }}</h1>
</template>
