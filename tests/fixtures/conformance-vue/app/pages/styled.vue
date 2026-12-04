<script lang="ts">
export const meta = { layout: "styled" }
</script>

<script setup lang="ts">
import { Link, useHead } from "@hamur/adapter-vue"

useHead({ title: "Styled one", meta: [{ name: "description", content: "Styled one page" }] })
</script>

<template>
  <main>
    <h1>Styled one</h1>
    <p><Link to="/styled-two">Styled two</Link></p>
  </main>
</template>
