<script setup lang="ts">
import { OTPField } from '@hamur/ui-vue/otp-field'
import { play } from '../play'

const OTP_LENGTH = 6
</script>

<template>
  <div class="field">
    <label for="otp-grouped">Verification code</label>
    <OTPField.Root id="otp-grouped" class="otp" :length="OTP_LENGTH" v-bind="play('Root')">
      <div class="otp-group">
        <OTPField.Input
          v-for="index in [0, 1, 2]"
          :key="index"
          class="input otp-input"
          :aria-label="index === 0 ? undefined : `Character ${index + 1} of ${OTP_LENGTH}`"
          v-bind="play('Input')"
        />
      </div>
      <OTPField.Separator class="otp-separator" v-bind="play('Separator')" />
      <div class="otp-group">
        <OTPField.Input
          v-for="index in [3, 4, 5]"
          :key="index"
          class="input otp-input"
          :aria-label="`Character ${index + 1} of ${OTP_LENGTH}`"
          v-bind="play('Input')"
        />
      </div>
    </OTPField.Root>
  </div>
</template>
