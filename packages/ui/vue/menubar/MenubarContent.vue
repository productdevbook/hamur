<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { menubarContentClassName } from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
import { DropdownMenuContent } from '../dropdown-menu'

// `side` and every other attribute fall through to DropdownMenuContent.
const props = withDefaults(
  defineProps<{
    positionerProps?: InstanceType<typeof DropdownMenuContent>['$props']['positionerProps']
    class?: HTMLAttributes['class']
    sideOffset?: number
    align?: 'start' | 'center' | 'end'
    alignOffset?: number
  }>(),
  { sideOffset: 8, align: 'start', alignOffset: -4 },
)
</script>

<template>
  <DropdownMenuContent
    data-slot="menubar-content"
    :positioner-props="props.positionerProps"
    :align="align"
    :align-offset="alignOffset"
    :side-offset="sideOffset"
    :class="cn(menubarContentClassName, props.class)"
  >
    <slot />
  </DropdownMenuContent>
</template>
