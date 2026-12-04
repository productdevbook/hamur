<script setup lang="ts">
import { ref } from "vue"
import { Link, Outlet } from "@hamur/adapter-vue"

const count = ref(0)
</script>

<template>
  <div>
    <button type="button" @click="count++">Clicked {{ count }}</button>
    <nav><Link to="/">Home</Link> <Link to="/about">About</Link></nav>
    <Outlet />
  </div>
</template>
