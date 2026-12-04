<script setup lang="ts">
import { ref } from "vue"
import { Link, Outlet } from "@hamur/adapter-vue"

const count = ref(0)
</script>

<template>
  <div class="root">
    <p>
      <button type="button" @click="count++">App root count {{ count }}</button>
    </p>
    <nav><Link to="/">Home</Link> <Link to="/about">About</Link></nav>
    <Outlet />
  </div>
</template>
