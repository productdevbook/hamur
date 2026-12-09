<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Popover as PopoverPrimitive } from '@hamur/ui-vue/popover'
import { popoverDescriptionClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PopoverPrimitive.Description
    data-slot="popover-description"
    :class="cn(popoverDescriptionClassName, props.class)"
  >
    <slot />
  </PopoverPrimitive.Description>
</template>
