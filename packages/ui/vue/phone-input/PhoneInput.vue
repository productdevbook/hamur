<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-vue/phone-input'
import { phoneInputClassName } from '../../styles/phone-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PhoneInputPrimitive.Root data-slot="phone-input" :class="cn(phoneInputClassName, props.class)">
    <slot />
  </PhoneInputPrimitive.Root>
</template>
