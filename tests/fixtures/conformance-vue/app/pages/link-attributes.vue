<script setup lang="ts">
import { Link } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1>Link attributes</h1>
    <Link
      to="/about"
      replace
      prefetch-on="visibility"
      view-transition
      pending-class="busy"
      prefetched-class="ready"
      :scroll="false"
      :prefetch-delay="150"
      mask="/"
      :unmask-on-reload="false"
      >Attributes probe</Link
    >
  </main>
</template>
