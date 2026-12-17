<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-vue/phone-input'
import { phoneInputGroupLabelClassName } from '../../styles/phone-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PhoneInputPrimitive.GroupLabel
    data-slot="phone-input-group-label"
    :class="cn(phoneInputGroupLabelClassName, props.class)"
  >
    <slot />
  </PhoneInputPrimitive.GroupLabel>
</template>
