<script setup lang="ts">
import { Link, Outlet } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1>Parent</h1>
    <nav><Link to="/">Home</Link> <Link to="/parent/child">Child</Link></nav>
    <Outlet />
  </main>
</template>
