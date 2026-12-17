<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-vue/phone-input'
import { phoneInputPositionerClassName } from '../../styles/phone-input.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; sideOffset?: number }>(),
  { sideOffset: 4 },
)
</script>

<template>
  <PhoneInputPrimitive.Positioner
    data-slot="phone-input-positioner"
    :side-offset="sideOffset"
    :class="cn(phoneInputPositionerClassName, props.class)"
  >
    <slot />
  </PhoneInputPrimitive.Positioner>
</template>
