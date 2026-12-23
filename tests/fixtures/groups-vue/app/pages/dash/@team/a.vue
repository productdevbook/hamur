<script lang="ts">
import { read } from "@hamur/adapter-vue"

function readTeam() {
  return { note: "slot a data" }
}

export const reads = { team: read(readTeam) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <p>Team A {{ data.team.note }}</p>
</template>
