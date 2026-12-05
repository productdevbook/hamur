<script setup lang="ts">
import { Outlet } from "@hamur/adapter-vue"
import Notifications from "./notifications.vue"
</script>

<template>
  <Suspense>
    <Notifications />
  </Suspense>
  <Outlet />
</template>
