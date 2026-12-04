<script setup lang="ts">
import { Link, useRoute } from "@hamur/adapter-vue"

const route = useRoute()
</script>

<template>
  <main>
    <h1>K62 Settings</h1>
    <p>K62 groups: {{ route.groups.join(",") }}</p>
    <p><Link to="/profile">K62 profile</Link></p>
  </main>
</template>
