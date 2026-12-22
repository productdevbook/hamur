<script lang="ts">
export const meta = { layout: false }
</script>

<script setup lang="ts">
import { Link, Outlet } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1>Gallery</h1>
    <Link to="/picture/one">Open picture</Link>
    <Outlet name="modal" />
  </main>
</template>
