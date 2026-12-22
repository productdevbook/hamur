<script lang="ts">
import { read } from "hamur/app"

const wait = () => new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 1500))

export const reads = { ready: read(wait) }
</script>

<template>
  <h1>Slow page</h1>
</template>
