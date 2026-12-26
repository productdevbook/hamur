<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import {
  comboboxChipClassName,
  comboboxChipRemoveClassName,
  comboboxIconClassName,
} from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; showRemove?: boolean }>(),
  { showRemove: true },
)

const button = h(Button, { variant: 'ghost', size: 'icon-xs' })
</script>

<template>
  <ComboboxPrimitive.Chip data-slot="combobox-chip" :class="cn(comboboxChipClassName, props.class)">
    <slot />
    <ComboboxPrimitive.ChipRemove
      v-if="showRemove"
      :render="button"
      :class="comboboxChipRemoveClassName"
      data-slot="combobox-chip-remove"
      aria-label="Remove item"
    >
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
    </ComboboxPrimitive.ChipRemove>
  </ComboboxPrimitive.Chip>
</template>
