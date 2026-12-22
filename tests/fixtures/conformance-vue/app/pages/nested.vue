<script setup lang="ts">
import { computed } from "vue"
import { Link, Outlet, useMatches } from "@hamur/adapter-vue"

const matches = useMatches()
const data = computed(() => matches.value.find((match) => match.name === "nested")?.data ?? null)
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
