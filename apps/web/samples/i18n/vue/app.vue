<script setup lang="ts">
import { Link, Outlet } from "@hamur/adapter-vue"
import { useI18n } from "@hamur/i18n/vue"

const { locale, switchLocalePath, t } = useI18n()
</script>

<template>
  <div>
    <h1>{{ t("home.title") }}</h1>
    <nav>
      <Link v-for="item in locale.locales" :key="item.code" :to="switchLocalePath(item.code)">{{ item.name }}</Link>
    </nav>
    <Outlet />
  </div>
</template>
