<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Popover as PopoverPrimitive } from '@hamur/ui-vue/popover'
import {
  popoverContentClassName,
  popoverScrollClassName,
  popoverContentPositionerClassName,
} from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

// The positioning props go to the positioner; every other attribute to the popup.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    positionerProps?: Pick<
      InstanceType<typeof PopoverPrimitive.Positioner>['$props'],
      | 'anchor'
      | 'positionMethod'
      | 'collisionBoundary'
      | 'collisionPadding'
      | 'sticky'
      | 'arrowPadding'
      | 'disableAnchorTracking'
      | 'collisionAvoidance'
    >
    class?: HTMLAttributes['class']
    side?: 'top' | 'bottom' | 'left' | 'right' | 'inline-start' | 'inline-end'
    sideOffset?: number
    align?: 'start' | 'center' | 'end'
    alignOffset?: number
  }>(),
  { side: 'bottom', sideOffset: 4, align: 'center', alignOffset: 0 },
)
</script>

<template>
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Positioner
      :align="align"
      :align-offset="alignOffset"
      :side="side"
      :side-offset="sideOffset"
      :class="popoverContentPositionerClassName"
      v-bind="props.positionerProps"
    >
      <PopoverPrimitive.Popup
        v-slot="slotProps"
        data-slot="popover-content"
        :class="cn(popoverContentClassName, popoverScrollClassName, props.class)"
        v-bind="$attrs"
      >
        <slot v-bind="slotProps" />
      </PopoverPrimitive.Popup>
    </PopoverPrimitive.Positioner>
  </PopoverPrimitive.Portal>
</template>
