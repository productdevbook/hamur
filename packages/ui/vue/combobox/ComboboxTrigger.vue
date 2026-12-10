<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import { comboboxTriggerClassName, comboboxTriggerIconClassName } from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ComboboxPrimitive.Trigger
    data-slot="combobox-trigger"
    :class="cn(comboboxTriggerClassName, props.class)"
  >
    <slot />
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      :class="comboboxTriggerIconClassName"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  </ComboboxPrimitive.Trigger>
</template>
