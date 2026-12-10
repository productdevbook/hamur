<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Accordion as AccordionPrimitive } from '@hamur/ui-vue/accordion'
import {
  accordionContentClassName,
  accordionContentInnerClassName,
} from '../../styles/accordion.ts'
import { cn } from '../../styles/utils.ts'

// As in base-vega, `class` goes to the panel's inner `<div>`; the panel keeps its own classes and
// takes every other attribute.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AccordionPrimitive.Panel data-slot="accordion-content" :class="accordionContentClassName">
    <div :class="cn(accordionContentInnerClassName, props.class)">
      <slot />
    </div>
  </AccordionPrimitive.Panel>
</template>
