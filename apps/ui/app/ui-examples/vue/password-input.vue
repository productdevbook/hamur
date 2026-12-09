<script setup lang="ts">
import { Label } from '@/components/ui/label'
import {
  PasswordInput,
  PasswordInputInput,
  PasswordInputToggle,
} from '@/components/ui/password-input'
</script>

<template>
  <div class="grid w-64 gap-2">
    <Label for="password-input-demo">Password</Label>
    <PasswordInput>
      <PasswordInputInput id="password-input-demo" />
      <PasswordInputToggle />
    </PasswordInput>
  </div>
</template>
