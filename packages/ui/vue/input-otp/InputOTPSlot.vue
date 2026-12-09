<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { OTPField as OTPFieldPrimitive } from '@hamur/ui-vue/otp-field'
import { inputOtpSlotClassName } from '../../styles/input-otp.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <OTPFieldPrimitive.Input
    data-slot="input-otp-slot"
    :class="cn(inputOtpSlotClassName, props.class)"
  />
</template>
