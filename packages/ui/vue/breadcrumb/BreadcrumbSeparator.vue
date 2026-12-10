<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Breadcrumb as BreadcrumbPrimitive } from '@hamur/ui-vue/breadcrumb'
import {
  breadcrumbSeparatorClassName,
  breadcrumbSeparatorIconClassName,
} from '../../styles/breadcrumb.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<!-- shadcn's `IconPlaceholder` (lucide `ChevronRightIcon`) as an inline SVG, so the item needs no
icon library; it shows when no slot content is given. -->
<template>
  <BreadcrumbPrimitive.Separator
    data-slot="breadcrumb-separator"
    role="presentation"
    :class="cn(breadcrumbSeparatorClassName, props.class)"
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
        :class="breadcrumbSeparatorIconClassName"
      >
        <path d="m9 18 6-6-6-6" />
      </svg>
    </slot>
  </BreadcrumbPrimitive.Separator>
</template>
