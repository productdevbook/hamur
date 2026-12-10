<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Accordion as AccordionPrimitive } from '@hamur/ui-vue/accordion'
import { accordionClassName } from '../../styles/accordion.ts'
import { cn } from '../../styles/utils.ts'

// `v-model:value` and every Base UI prop fall through to the Base UI root.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AccordionPrimitive.Root data-slot="accordion" :class="cn(accordionClassName, props.class)">
    <slot />
  </AccordionPrimitive.Root>
</template>
