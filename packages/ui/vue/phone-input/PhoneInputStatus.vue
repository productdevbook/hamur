<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-vue/phone-input'
import { phoneInputStatusClassName } from '../../styles/phone-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PhoneInputPrimitive.Status
    data-slot="phone-input-status"
    :class="cn(phoneInputStatusClassName, props.class)"
  >
    <slot />
  </PhoneInputPrimitive.Status>
</template>
