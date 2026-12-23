<script lang="ts">
import { loadBrisk } from "#server"
import { read } from "hamur/app"

export const reads = { brisk: read(loadBrisk) }

export const meta = { layout: "counter" }
</script>

<template>
  <h1 id="brisk">Brisk page</h1>
</template>
