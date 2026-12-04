<script setup lang="ts">
import { useUserSession } from "@hamur/auth/vue"
import { Link } from "@hamur/adapter-vue"

const { loggedIn, user, clear } = useUserSession()
</script>

<template>
  <main>
    <h1>Home</h1>
    <p>{{ loggedIn ? `Welcome ${user?.name}` : "Logged out" }}</p>
    <button type="button" @click="clear()">Log out</button>
    <Link to="/admin">Admin</Link>
  </main>
</template>
