<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { PasswordInput } from '@hamur/ui-vue/password-input'
import { play } from './_play'
</script>

<template>
  <Field.Root name="password" class="field">
    <Field.Label>Password</Field.Label>
    <PasswordInput.Root class="password-input" v-bind="play('Root')">
      <PasswordInput.Input class="input password-input-input" v-bind="play('Input')" />
      <PasswordInput.Toggle class="password-input-toggle" v-bind="play('Toggle')">
        <PasswordInput.Indicator class="password-input-indicator" v-bind="play('Indicator')">
          <svg
            v-for="off in [false, true]"
            :key="String(off)"
            :class="['password-input-icon', off ? 'password-input-eye-off' : 'password-input-eye']"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8Z" />
            <circle cx="8" cy="8" r="2" />
            <path v-if="off" d="m2.5 2.5 11 11" />
          </svg>
        </PasswordInput.Indicator>
      </PasswordInput.Toggle>
    </PasswordInput.Root>
    <Field.Description class="muted"
      >The eye shows the password as text, and hides it again.</Field.Description
    >
  </Field.Root>
</template>
