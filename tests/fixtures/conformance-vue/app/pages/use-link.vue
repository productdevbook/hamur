<script setup lang="ts">
import { useHead } from "@hamur/adapter-vue"
import MyButtonLink from "../components/MyButtonLink.vue"

useHead({ title: "Use link", titleTemplate: "%s · Conformance" })
</script>

<template>
  <main>
    <h1>Use link</h1>
    <MyButtonLink to="/use-link" label="Self" />
    <MyButtonLink to="/about" label="Away" />
  </main>
</template>
