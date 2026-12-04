<script setup lang="ts">
import { Link, useHead } from "@hamur/adapter-vue"

useHead({ title: "Head page" })
</script>

<template>
  <main>
    <h1>Head</h1>
    <p>The tab title is "Head page · Hamur Vue": the page wins over the layout's "Layout".</p>
    <nav>
      <Link to="/">Home</Link>
    </nav>
  </main>
</template>
