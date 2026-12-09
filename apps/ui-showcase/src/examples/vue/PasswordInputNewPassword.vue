<script setup lang="ts">
import { computed, ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { Meter } from '@hamur/ui-vue/meter'
import { PasswordInput } from '@hamur/ui-vue/password-input'
import { play } from '../play'

const strengths = ['Too short', 'Weak', 'Fair', 'Good', 'Strong']
const password = ref('')
const created = ref('')
const strength = computed(
  () => [8, 12, 16, 20].filter((length) => password.value.length >= length).length,
)
const onFormSubmit = (values: Record<string, unknown>) => {
  created.value = `Created an account for ${String(values.email)}`
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="email" class="field">
      <Field.Label>Email</Field.Label>
      <Field.Control
        type="email"
        class="input"
        autocomplete="email"
        required
        placeholder="ada@example.com"
      />
      <Field.Error class="error" />
    </Field.Root>
    <Field.Root name="password" class="field">
      <Field.Label>Password</Field.Label>
      <PasswordInput.Root class="password-input" v-bind="play('Root')">
        <PasswordInput.Input
          v-model:value="password"
          class="input password-input-input"
          auto-complete="new-password"
          required
          minlength="8"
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
      <Meter.Root
        class="range password-input-meter"
        :value="strength"
        :max="4"
        :get-aria-value-text="(_: string, value: number) => strengths[value]"
      >
        <Meter.Label class="muted">Strength</Meter.Label>
        <Meter.Track class="range-track">
          <Meter.Indicator class="range-fill" />
        </Meter.Track>
      </Meter.Root>
      <Field.Description class="muted"
        >{{ strengths[strength] }}. Use at least 8 characters; a longer one is
        stronger.</Field.Description
      >
      <Field.Error class="error" match="valueMissing">Choose a password.</Field.Error>
      <Field.Error class="error" match="tooShort">Use at least 8 characters.</Field.Error>
    </Field.Root>
    <button class="button" type="submit">Create account</button>
    <p v-if="created" class="muted">{{ created }}</p>
  </Form>
</template>
