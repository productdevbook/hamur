<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { OTPField as OTPFieldPrimitive } from '@hamur/ui-vue/otp-field'
import { inputOtpClassName } from '../../styles/input-otp.ts'
import { cn } from '../../styles/utils.ts'

// shadcn's names over Base UI's OTP Field: `InputOTP` is the root (`length`, not input-otp's
// `maxLength`; `class` styles the container, so there is no `containerClass`), and each
// `InputOTPSlot` is an OTP Field input that takes its index from its order, so it has no `index`.
// `length` is declared (Base UI requires it, and Vue's types reject a required prop left to the
// attributes) and passed on; `v-model:value` and every other Base UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class']; length: number }>()
</script>

<template>
  <OTPFieldPrimitive.Root
    data-slot="input-otp"
    :length="props.length"
    :spellcheck="false"
    :class="cn(inputOtpClassName, props.class)"
  >
    <slot />
  </OTPFieldPrimitive.Root>
</template>
