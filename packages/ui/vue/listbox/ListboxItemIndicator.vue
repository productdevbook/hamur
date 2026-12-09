<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Listbox as ListboxPrimitive } from '@hamur/ui-vue/listbox'
import {
  listboxItemIndicatorCheckClassName,
  listboxItemIndicatorClassName,
} from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListboxPrimitive.ItemIndicator
    data-slot="listbox-item-indicator"
    :class="cn(listboxItemIndicatorClassName, props.class)"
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
        :class="listboxItemIndicatorCheckClassName"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </slot>
  </ListboxPrimitive.ItemIndicator>
</template>
