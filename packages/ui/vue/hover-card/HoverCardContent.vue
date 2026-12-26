<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PreviewCard as PreviewCardPrimitive } from '@hamur/ui-vue/preview-card'
import {
  hoverCardContentClassName,
  hoverCardContentPositionerClassName,
} from '../../styles/hover-card.ts'
import { cn } from '../../styles/utils.ts'

// The positioning props go to the positioner; every other attribute to the popup.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    positionerProps?: Pick<
      InstanceType<typeof PreviewCardPrimitive.Positioner>['$props'],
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
  { side: 'bottom', sideOffset: 4, align: 'center', alignOffset: 4 },
)
</script>

<template>
  <PreviewCardPrimitive.Portal data-slot="hover-card-portal">
    <PreviewCardPrimitive.Positioner
      :align="align"
      :align-offset="alignOffset"
      :side="side"
      :side-offset="sideOffset"
      :class="hoverCardContentPositionerClassName"
      v-bind="props.positionerProps"
    >
      <PreviewCardPrimitive.Popup
        v-slot="slotProps"
        data-slot="hover-card-content"
        :class="cn(hoverCardContentClassName, props.class)"
        v-bind="$attrs"
      >
        <slot v-bind="slotProps" />
      </PreviewCardPrimitive.Popup>
    </PreviewCardPrimitive.Positioner>
  </PreviewCardPrimitive.Portal>
</template>
