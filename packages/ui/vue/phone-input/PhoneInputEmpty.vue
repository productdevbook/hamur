<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-vue/phone-input'
import { phoneInputEmptyClassName } from '../../styles/phone-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PhoneInputPrimitive.Empty
    data-slot="phone-input-empty"
    :class="cn(phoneInputEmptyClassName, props.class)"
  >
    <slot />
  </PhoneInputPrimitive.Empty>
</template>
