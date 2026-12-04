<script setup lang="ts">
import { AuthState, useUserSession } from "@hamur/auth/vue"

const { loggedIn, user, clear } = useUserSession()
</script>

<template>
  <button v-if="loggedIn" type="button" @click="clear()">Log out {{ user?.name }}</button>
  <a v-else href="/login">Log in</a>
  <AuthState>
    <template #placeholder><p>Loading session</p></template>
    <template #default="state"
      ><p>{{ state.loggedIn ? `Welcome ${state.user?.name}` : "Logged out" }}</p></template
    >
  </AuthState>
</template>
