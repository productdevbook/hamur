<script lang="ts">
import { loadShopId } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { shopId: read(loadShopId) }
</script>

<template>
  <h1>K61 product</h1>
</template>
