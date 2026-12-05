<script setup lang="ts">
import { Outlet, useHead } from "@hamur/adapter-vue"
import UApp from "@nuxt/ui/components/App.vue"
import { useNuxtUi } from "./nuxt-ui/setup.ts"
import "./assets/css/main.css"

useNuxtUi()
useHead({ htmlAttrs: { lang: "en" } })
</script>

<template>
  <UApp>
    <Outlet />
  </UApp>
</template>
