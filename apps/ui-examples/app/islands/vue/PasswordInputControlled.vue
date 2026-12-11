<script setup lang="ts">
import { ref } from 'vue'
import { Checkbox } from '@hamur/ui-vue/checkbox'
import { Field } from '@hamur/ui-vue/field'
import { PasswordInput } from '@hamur/ui-vue/password-input'
import { play } from './_play'

const visible = ref(false)
</script>

<template>
  <div class="stack">
    <Field.Root name="wifi" class="field">
      <Field.Label>Wi-Fi password</Field.Label>
      <PasswordInput.Root v-model:visible="visible" class="password-input" v-bind="play('Root')">
        <PasswordInput.Input
          class="input password-input-input"
          default-value="correct horse battery staple"
          v-bind="play('Input')"
        />
        <PasswordInput.Toggle class="password-input-toggle" v-bind="play('Toggle')">
          <PasswordInput.Indicator class="password-input-indicator" v-bind="play('Indicator')">
            <svg
              v-for="off in [false, true]"
              :key="String(off)"
              :class="[
                'password-input-icon',
                off ? 'password-input-eye-off' : 'password-input-eye',
              ]"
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
    </Field.Root>
    <label class="row">
      <Checkbox.Root v-model:checked="visible" class="checkbox">
        <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
      </Checkbox.Root>
      Show the password
    </label>
    <p class="muted">The password is {{ visible ? 'shown' : 'hidden' }}</p>
  </div>
</template>
