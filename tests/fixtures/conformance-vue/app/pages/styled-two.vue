<script lang="ts">
export const meta = { layout: "styled" }
</script>

<script setup lang="ts">
import { Link, useHead } from "@hamur/adapter-vue"

useHead({ title: "Styled two", meta: [{ name: "description", content: "Styled two page" }] })
</script>

<template>
  <main>
    <h1>Styled two</h1>
    <p><Link to="/styled">Styled one</Link></p>
  </main>
</template>
