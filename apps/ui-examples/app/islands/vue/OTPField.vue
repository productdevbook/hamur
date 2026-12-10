<script setup lang="ts">
import { ref } from 'vue'
import { OTPField } from '@hamur/ui-vue/otp-field'
import { play } from './_play'

const slots = [0, 1, 2, 3, 4, 5]
const code = ref('')
const entered = ref<string | null>(null)
</script>

<template>
  <div class="stack">
    <label for="otp-code">Verification code</label>
    <OTPField.Root
      id="otp-code"
      class="otp"
      :length="6"
      @value-change="
        (value: string) => {
          code = value
          entered = null
        }
      "
      @value-complete="(value: string) => (entered = value)"
      v-bind="play('Root')"
    >
      <template v-for="index in slots" :key="index">
        <OTPField.Separator v-if="index === 3" class="otp-separator" v-bind="play('Separator')" />
        <OTPField.Input
          class="input otp-input"
          :aria-label="index === 0 ? undefined : `Character ${index + 1} of 6`"
          v-bind="play('Input')"
        />
      </template>
    </OTPField.Root>
    <p class="muted">{{ entered ? `Code entered: ${entered}` : `${code.length} of 6 digits` }}</p>
  </div>
</template>
