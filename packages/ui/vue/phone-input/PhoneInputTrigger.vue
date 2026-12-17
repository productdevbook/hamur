<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-vue/phone-input'
import { phoneInputTriggerClassName } from '../../styles/phone-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PhoneInputPrimitive.Trigger
    data-slot="phone-input-trigger"
    :class="cn(phoneInputTriggerClassName, props.class)"
  >
    <slot />
  </PhoneInputPrimitive.Trigger>
</template>
