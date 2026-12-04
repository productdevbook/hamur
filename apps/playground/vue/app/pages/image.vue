<script setup lang="ts">
import { Img, Picture } from "@hamur/image/vue"
</script>

<template>
  <main>
    <h1>Image</h1>
    <Img src="/hero.png" alt="A gradient" :width="320" :height="180" sizes="100vw md:50vw" />
    <Picture src="/hero.png" alt="The same gradient as a picture" :width="320" :height="180" :format="['webp']" />
  </main>
</template>
