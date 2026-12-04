<script setup lang="ts">
import { ContentRenderer, useContentPage } from "@hamur/content/vue"

const page = await useContentPage("docs")
</script>

<template>
  <main>
    <ContentRenderer :value="page" />
  </main>
</template>
