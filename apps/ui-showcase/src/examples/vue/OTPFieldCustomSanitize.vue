<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { OTPField } from '@hamur/ui-vue/otp-field'
import { play } from '../play'

const CODE_LENGTH = 6
const slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)

function normalizeRecoveryCode(value: string) {
  return value.toUpperCase()
}

// A shake on the focused slot and a polite message when a character is rejected.
const focusedIndex = ref(0)
const invalidPulse = ref(0)
const statusMessage = ref('')
let timeout: ReturnType<typeof setTimeout> | null = null
let skipClear = false
onBeforeUnmount(() => {
  if (timeout != null) clearTimeout(timeout)
})

function handleValueChange() {
  if (skipClear) {
    skipClear = false
    return
  }
  if (timeout != null) clearTimeout(timeout)
  timeout = null
  invalidPulse.value = 0
  statusMessage.value = ''
}

function handleValueInvalid(value: string) {
  skipClear = true
  invalidPulse.value += 1
  statusMessage.value = `Unsupported characters were ignored from ${value}.`
  if (timeout != null) clearTimeout(timeout)
  timeout = setTimeout(() => {
    timeout = null
    invalidPulse.value = 0
  }, 400)
}

const activeInvalidIndex = computed(() => (invalidPulse.value > 0 ? focusedIndex.value : -1))
const invalidClass = computed(() =>
  invalidPulse.value === 0 ? '' : invalidPulse.value % 2 === 0 ? 'otp-invalid-b' : 'otp-invalid-a',
)
</script>

<template>
  <div class="field">
    <label for="otp-sanitize">Recovery code</label>
    <OTPField.Root
      id="otp-sanitize"
      class="otp"
      :length="CODE_LENGTH"
      validation-type="alphanumeric"
      :normalize-value="normalizeRecoveryCode"
      aria-describedby="otp-sanitize-description"
      @value-change="handleValueChange"
      @value-invalid="handleValueInvalid"
      v-bind="play('Root')"
    >
      <OTPField.Input
        v-for="index in slots"
        :key="index"
        :class="['input otp-input', activeInvalidIndex === index ? invalidClass : '']"
        :aria-label="index === 0 ? undefined : `Character ${index + 1} of ${CODE_LENGTH}`"
        @focus="focusedIndex = index"
        v-bind="play('Input')"
      />
    </OTPField.Root>
    <p id="otp-sanitize-description" class="muted">
      Letters and digits only. Letters are converted to uppercase.
    </p>
    <span aria-live="polite" class="sr-only">{{ statusMessage }}</span>
  </div>
</template>
