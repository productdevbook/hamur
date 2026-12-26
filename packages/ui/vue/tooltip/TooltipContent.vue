<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tooltip as TooltipPrimitive } from '@hamur/ui-vue/tooltip'
import {
  tooltipArrowClassName,
  tooltipContentClassName,
  tooltipContentPositionerClassName,
} from '../../styles/tooltip.ts'
import { cn } from '../../styles/utils.ts'

// The positioning props go to the positioner; every other attribute to the popup.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    positionerProps?: Pick<
      InstanceType<typeof TooltipPrimitive.Positioner>['$props'],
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
  { side: 'top', sideOffset: 4, align: 'center', alignOffset: 0 },
)
</script>

<template>
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Positioner
      :align="align"
      :align-offset="alignOffset"
      :side="side"
      :side-offset="sideOffset"
      :class="tooltipContentPositionerClassName"
      v-bind="props.positionerProps"
    >
      <TooltipPrimitive.Popup
        v-slot="slotProps"
        data-slot="tooltip-content"
        :class="cn(tooltipContentClassName, props.class)"
        v-bind="$attrs"
      >
        <slot v-bind="slotProps" />
        <TooltipPrimitive.Arrow :class="tooltipArrowClassName" />
      </TooltipPrimitive.Popup>
    </TooltipPrimitive.Positioner>
  </TooltipPrimitive.Portal>
</template>
