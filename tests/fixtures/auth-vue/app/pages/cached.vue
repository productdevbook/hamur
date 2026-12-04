<script setup lang="ts">
import { AuthState } from "@hamur/auth/vue"
</script>

<template>
  <main>
    <h1>Cached</h1>
    <AuthState>
      <template #default="{ loggedIn, user }">
        <p>{{ loggedIn ? `Welcome ${user?.name}` : "Logged out" }}</p>
      </template>
      <template #placeholder>
        <p>Loading session</p>
      </template>
    </AuthState>
  </main>
</template>
