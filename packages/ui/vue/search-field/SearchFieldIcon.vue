<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SearchField as SearchFieldPrimitive } from '@hamur/ui-vue/search-field'
import { searchFieldIconClassName, searchFieldIconSvgClassName } from '../../styles/search-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SearchFieldPrimitive.Icon
    data-slot="search-field-icon"
    :class="cn(searchFieldIconClassName, props.class)"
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
        :class="searchFieldIconSvgClassName"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
    </slot>
  </SearchFieldPrimitive.Icon>
</template>
