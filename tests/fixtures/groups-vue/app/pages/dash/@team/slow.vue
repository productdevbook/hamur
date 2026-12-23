<script lang="ts">
import { loadDashTeamSlow } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { dashTeamSlow: read(loadDashTeamSlow) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <p>Team Slow {{ data.dashTeamSlow.note }}</p>
</template>
