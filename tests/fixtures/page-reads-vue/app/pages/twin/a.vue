<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { getVisit } from "#server"

export const meta = { layout: false }

export const reads = { visit: read(getVisit) }
</script>

<script setup lang="ts">
import { Link, useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>Twin</h1>
    <p>Visit {{ data.visit.run }} of the twin</p>
    <Link to="/twin/b">Other twin</Link>
  </main>
</template>
