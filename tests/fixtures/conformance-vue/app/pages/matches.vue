<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { loadMatches } from "#server"

export const meta = { layout: "matches" }

export const reads = { matches: read(loadMatches) }
</script>

<script setup lang="ts">
import { Link, Outlet, useRouter } from "@hamur/adapter-vue"

const router = useRouter()
</script>

<template>
  <section>
    <h1>Matches</h1>
    <p><Link to="/matches/child">Matches child</Link></p>
    <p><Link to="/matches">Matches parent</Link></p>
    <button @click="router.refresh(loadMatches)">Invalidate matches</button>
    <Outlet />
  </section>
</template>
