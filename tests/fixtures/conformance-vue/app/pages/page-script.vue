<script setup lang="ts">
import { HeadScript, Link } from "@hamur/adapter-vue"
import CopyButton from "../components/CopyButton.vue"
import copy from "../components/copy.ts?script"
</script>

<template>
  <main>
    <h1>Page script</h1>
    <HeadScript v-bind="copy" />
    <CopyButton />
    <CopyButton />
    <p><Link to="/about">Leave page script</Link></p>
  </main>
</template>
