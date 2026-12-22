<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { getVisit } from "#server"

export const reads = { visit: read(getVisit) }
</script>

<template>
  <div>
    <header>Shelf</header>
    <slot />
  </div>
</template>
