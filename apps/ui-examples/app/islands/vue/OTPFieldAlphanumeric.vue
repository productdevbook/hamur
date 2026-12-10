<script setup lang="ts">
import { OTPField } from '@hamur/ui-vue/otp-field'
import { play } from './_play'

const CODE_LENGTH = 6
const slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)
</script>

<template>
  <div class="field">
    <label for="otp-alphanumeric">Recovery code</label>
    <OTPField.Root
      id="otp-alphanumeric"
      class="otp"
      :length="CODE_LENGTH"
      validation-type="alphanumeric"
      aria-describedby="otp-alphanumeric-description"
      v-bind="play('Root')"
    >
      <OTPField.Input
        v-for="index in slots"
        :key="index"
        class="input otp-input"
        :aria-label="index === 0 ? undefined : `Character ${index + 1} of ${CODE_LENGTH}`"
        v-bind="play('Input')"
      />
    </OTPField.Root>
    <p id="otp-alphanumeric-description" class="muted">
      Accept letters and numbers for backup codes such as <code class="code">A7C9XZ</code>.
    </p>
  </div>
</template>
