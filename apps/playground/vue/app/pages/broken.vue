<script lang="ts">
import { createError, read } from "hamur/app"

const fail = (): never => {
  throw createError({ status: 500, message: "The loader failed" })
}

export const reads = { broken: read(fail) }
</script>

<template>
  <h1>Broken page</h1>
</template>
