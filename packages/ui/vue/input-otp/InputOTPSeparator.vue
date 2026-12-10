<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { OTPField as OTPFieldPrimitive } from '@hamur/ui-vue/otp-field'
import { inputOtpSeparatorClassName } from '../../styles/input-otp.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <OTPFieldPrimitive.Separator
    data-slot="input-otp-separator"
    :class="cn(inputOtpSeparatorClassName, props.class)"
  >
    <!-- lucide's `Minus`, inline (10 · As built, BN-309). -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
    </svg>
  </OTPFieldPrimitive.Separator>
</template>
