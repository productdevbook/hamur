<script setup lang="ts">
import { OTPField } from '@hamur/ui-vue/otp-field'
import { play } from '../play'

const CODE_LENGTH = 6
const slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)
</script>

<template>
  <div class="field">
    <label for="otp-password">Access code</label>
    <OTPField.Root
      id="otp-password"
      class="otp"
      :length="CODE_LENGTH"
      mask
      aria-describedby="otp-password-description"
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
    <p id="otp-password-description" class="muted">
      Use <code class="code">mask</code> to obscure the code on shared screens.
    </p>
  </div>
</template>
