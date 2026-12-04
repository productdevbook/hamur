<script lang="ts">
import { guest } from "@hamur/auth/route-middleware"

export const meta = { middleware: [guest] }
</script>

<script setup lang="ts">
import { useUserSession } from "@hamur/auth/vue"
import { $fetch, navigateTo } from "hamur/app"

const session = useUserSession()
const login = async () => {
  await $fetch("/login", { method: "POST" })
  await session.fetch()
  await navigateTo(location.pathname + location.search, { replace: true })
}
</script>

<template>
  <main>
    <h1>Login</h1>
    <button type="button" @click="login()">Log in</button>
  </main>
</template>
