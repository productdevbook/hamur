<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { loadMatchesChild } from "#server"

export const meta = { layout: "matches" }

export const reads = { matchesChild: read(loadMatchesChild) }
</script>

<template>
  <p>Matches child page</p>
</template>
