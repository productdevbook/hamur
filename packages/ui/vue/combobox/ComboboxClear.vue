<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import { comboboxIconClassName } from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'
import { InputGroupButton } from '../input-group'

// Not exported, as in shadcn: ComboboxInput renders it with `showClear`.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const button = h(InputGroupButton, { variant: 'ghost', size: 'icon-xs' })
</script>

<template>
  <ComboboxPrimitive.Clear data-slot="combobox-clear" aria-label="Clear selection" :render="button" :class="cn(props.class)">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      :class="comboboxIconClassName"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  </ComboboxPrimitive.Clear>
</template>
