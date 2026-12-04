<script setup lang="ts">
import { Link, useHead } from "@hamur/adapter-vue"

useHead({ htmlAttrs: { lang: "en" } })
</script>

<template>
  <div>
    <header>
      <nav><Link to="/">Home</Link> <Link to="/about">About</Link> <Link to="/blog/hello">Blog</Link></nav>
    </header>
    <slot />
  </div>
</template>
