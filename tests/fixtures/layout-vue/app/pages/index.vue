<script setup lang="ts">
import { Link, useLayout } from "@hamur/adapter-vue"

const layout = useLayout()
</script>

<template>
  <main>
    <h1>Home page</h1>
    <p>Layout {{ String(layout.name) }}</p>
    <Link to="/guest">Guest</Link>
    <Link to="/held?late=1">Late</Link>
    <Link to="/held">Held</Link>
  </main>
</template>
