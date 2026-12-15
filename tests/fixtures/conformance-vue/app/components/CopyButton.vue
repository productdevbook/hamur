<script setup lang="ts">
import { useHead } from "@hamur/adapter-vue"
import copy from "./copy.ts?script"

useHead({ script: [copy] })
</script>

<template>
  <button type="button" data-copy="">Copy</button>
</template>
