<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Accordion as AccordionPrimitive } from '@hamur/ui-vue/accordion'
import { accordionItemClassName } from '../../styles/accordion.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AccordionPrimitive.Item
    data-slot="accordion-item"
    :class="cn(accordionItemClassName, props.class)"
  >
    <slot />
  </AccordionPrimitive.Item>
</template>
