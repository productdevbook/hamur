<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-vue/phone-input'
import { phoneInputItemClassName } from '../../styles/phone-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PhoneInputPrimitive.Item
    data-slot="phone-input-item"
    :class="cn(phoneInputItemClassName, props.class)"
  >
    <slot />
  </PhoneInputPrimitive.Item>
</template>
