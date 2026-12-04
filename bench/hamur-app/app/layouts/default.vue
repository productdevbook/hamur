<script setup lang="ts">
import { ref } from "vue"
import { Link } from "@hamur/adapter-vue"

const count = ref(0)
</script>

<template>
  <div>
    <header>
      <nav><Link to="/">Home</Link> <Link to="/posts">Posts</Link></nav>
      <button type="button" @click="count++">Layout count {{ count }}</button>
    </header>
    <slot />
  </div>
</template>
