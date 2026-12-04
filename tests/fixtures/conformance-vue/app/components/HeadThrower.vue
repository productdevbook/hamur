<script setup lang="ts">
import { useHead } from "@hamur/adapter-vue"

useHead({ meta: [{ name: "k32-leak" }] })
throw new Error("kaboom")
</script>

<template>
  <p>Thrower</p>
</template>
