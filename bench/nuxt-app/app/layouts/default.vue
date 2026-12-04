<script setup lang="ts">
const count = ref(0)
</script>

<template>
  <div>
    <header>
      <nav><NuxtLink to="/">Home</NuxtLink> <NuxtLink to="/posts">Posts</NuxtLink></nav>
      <button type="button" @click="count++">Layout count {{ count }}</button>
    </header>
    <slot />
  </div>
</template>
