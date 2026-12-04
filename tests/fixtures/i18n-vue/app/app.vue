<script setup lang="ts">
import { Link, Outlet } from "@hamur/adapter-vue"
import { useI18n } from "@hamur/i18n/vue"

const { switchLocalePath } = useI18n()
</script>

<template>
  <div>
    <nav>
      <Link :to="switchLocalePath('en')" locale="en">English</Link>
      <Link :to="switchLocalePath('fr')">Français</Link>
      <Link :to="switchLocalePath('ar')">العربية</Link>
      <Link to="/about">About us</Link>
    </nav>
    <Outlet />
  </div>
</template>
