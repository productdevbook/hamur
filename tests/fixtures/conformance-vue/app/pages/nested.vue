<script setup lang="ts">
import { Link, Outlet, useData } from "@hamur/adapter-vue"

const data = useData()
</script>

<template>
  <section>
    <p>Parent</p>
    <p>Parent data: {{ JSON.stringify(data) }}</p>
    <p><Link to="/nested/child">Child</Link></p>
    <p><Link to="/nested">Parent</Link></p>
    <Outlet />
  </section>
</template>
