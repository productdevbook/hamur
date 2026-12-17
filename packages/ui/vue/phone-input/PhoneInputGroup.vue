<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-vue/phone-input'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PhoneInputPrimitive.Group data-slot="phone-input-group" :class="cn(props.class)">
    <slot />
  </PhoneInputPrimitive.Group>
</template>
