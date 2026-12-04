<script lang="ts">
export const meta = { layout: "matches" }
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
    <button @click="router.refresh('matches:parent')">Invalidate matches</button>
    <Outlet />
  </section>
</template>
