<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { k77Read } from "#server"

export const reads = { value: read(k77Read, { from: "k77" }) }
</script>

<script setup lang="ts">
import { Link, Outlet, useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>K77</h1>
    <p>Data: {{ JSON.stringify(data) }}</p>
    <p><Link to="/k77/child">K77 child</Link></p>
    <p><Link to="/k77/other">K77 other</Link></p>
    <Outlet />
  </main>
</template>
