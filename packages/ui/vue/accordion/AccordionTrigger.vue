<script setup lang="ts">
import type { HTMLAttributes, VNode } from 'vue'
import { Accordion as AccordionPrimitive } from '@hamur/ui-vue/accordion'
import {
  accordionHeaderClassName,
  accordionTriggerClassName,
  accordionTriggerIconClassName,
  accordionTriggerOpenIconClassName,
} from '../../styles/accordion.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; headerRender?: VNode }>()
</script>

<!-- lucide's chevrons, inline and hidden from assistive technology. -->
<template>
  <AccordionPrimitive.Header :render="props.headerRender" :class="accordionHeaderClassName">
    <AccordionPrimitive.Trigger
      data-slot="accordion-trigger"
      :class="cn(accordionTriggerClassName, props.class)"
    >
      <slot />
      <svg
        data-slot="accordion-trigger-icon"
        :class="accordionTriggerIconClassName"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
      <svg
        data-slot="accordion-trigger-icon"
        :class="accordionTriggerOpenIconClassName"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m18 15-6-6-6 6" />
      </svg>
    </AccordionPrimitive.Trigger>
  </AccordionPrimitive.Header>
</template>
