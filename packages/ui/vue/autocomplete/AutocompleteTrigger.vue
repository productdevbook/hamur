<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import {
  autocompleteTriggerClassName,
  autocompleteTriggerLabelClassName,
} from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'ghost', size: 'icon-xs' },
)
</script>

<template>
  <AutocompletePrimitive.Trigger
    data-slot="autocomplete-trigger"
    :class="cn(buttonVariants({ variant, size }), autocompleteTriggerClassName, props.class)"
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m6 9 6 6 6-6" /></svg
      ><span :class="autocompleteTriggerLabelClassName">Show suggestions</span>
    </slot>
  </AutocompletePrimitive.Trigger>
</template>
