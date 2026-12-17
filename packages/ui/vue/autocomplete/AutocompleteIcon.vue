<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { autocompleteIconClassName } from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AutocompletePrimitive.Icon
    data-slot="autocomplete-icon"
    :class="cn(autocompleteIconClassName, props.class)"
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
        <path d="m6 9 6 6 6-6" />
      </svg>
    </slot>
  </AutocompletePrimitive.Icon>
</template>
