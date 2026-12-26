<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Popover as PopoverPrimitive } from '@hamur/ui-vue/popover'
import { buttonVariants } from '../button'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PopoverPrimitive.Close data-slot="popover-close" :class="cn(buttonVariants(), props.class)"
  >
    <slot />
  </PopoverPrimitive.Close>
</template>
