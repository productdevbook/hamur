<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { inputOtpGroupClassName } from '../../styles/input-otp.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="input-otp-group" :class="cn(inputOtpGroupClassName, props.class)">
    <slot />
  </div>
</template>
