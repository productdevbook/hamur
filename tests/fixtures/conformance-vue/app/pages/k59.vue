<script lang="ts">
export const meta = { layout: "k59" }
</script>

<script setup lang="ts">
import { Link, Outlet, useRouter } from "@hamur/adapter-vue"

const router = useRouter()
</script>

<template>
  <section>
    <h1>K59</h1>
    <p><Link to="/k59/child">K59 child</Link></p>
    <p><Link to="/k59">K59 parent</Link></p>
    <button @click="router.refresh('k59:a')">Refresh a</button>
    <button @click="router.refresh()">Refresh all</button>
    <Outlet />
  </section>
</template>
