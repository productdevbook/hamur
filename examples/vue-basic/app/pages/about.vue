<script setup lang="ts">
import { Link, useHead } from "@hamur/adapter-vue"

useHead({ title: "About" })
</script>

<template>
  <main>
    <h1>About</h1>
    <p>Edit <code>app/pages/about.vue</code> and save to see this page change.</p>
    <Link to="/">Home</Link>
  </main>
</template>
