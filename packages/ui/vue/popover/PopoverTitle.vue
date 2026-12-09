<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Popover as PopoverPrimitive } from '@hamur/ui-vue/popover'
import { popoverTitleClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PopoverPrimitive.Title data-slot="popover-title" :class="cn(popoverTitleClassName, props.class)">
    <slot />
  </PopoverPrimitive.Title>
</template>
