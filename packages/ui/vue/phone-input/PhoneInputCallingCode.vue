<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useSlots } from 'vue'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-vue/phone-input'
import { phoneInputCallingCodeClassName } from '../../styles/phone-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

// The slots go to the Base UI part as they are, and only when written: a part left empty draws its own content, which a slot re-declared in this template would replace with nothing.
const slots = useSlots()

const element = () =>
  h(
    PhoneInputPrimitive.CallingCode,
    {
      'data-slot': 'phone-input-calling-code',
      class: cn(phoneInputCallingCodeClassName, props.class),
    },
    slots.default ? { default: slots.default } : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
