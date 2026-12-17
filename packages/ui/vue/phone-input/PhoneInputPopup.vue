<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-vue/phone-input'
import { phoneInputPopupClassName } from '../../styles/phone-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PhoneInputPrimitive.Popup
    data-slot="phone-input-popup"
    :class="cn(phoneInputPopupClassName, props.class)"
  >
    <slot />
  </PhoneInputPrimitive.Popup>
</template>
