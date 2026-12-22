<script lang="ts">
import { loadDashTeamBroken } from "#server"
import { read } from "hamur/app"

export const reads = { dashTeamBroken: read(loadDashTeamBroken) }
</script>

<template>
  <p>Team Broken</p>
</template>
