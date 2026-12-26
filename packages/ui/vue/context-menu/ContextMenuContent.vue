<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
import {
  contextMenuContentClassName,
  contextMenuContentPositionerClassName,
} from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'

// The positioning props go to the positioner; every other attribute to the popup.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    positionerProps?: Pick<
      InstanceType<typeof ContextMenuPrimitive.Positioner>['$props'],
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
  { side: 'right', sideOffset: 0, align: 'start', alignOffset: 4 },
)
</script>

<template>
  <ContextMenuPrimitive.Portal>
    <ContextMenuPrimitive.Positioner
      :class="contextMenuContentPositionerClassName"
      :align="align"
      :align-offset="alignOffset"
      :side="side"
      :side-offset="sideOffset"
      v-bind="props.positionerProps"
    >
      <ContextMenuPrimitive.Popup
        v-slot="slotProps"
        data-slot="context-menu-content"
        :class="cn(contextMenuContentClassName, props.class)"
        v-bind="$attrs"
      >
        <slot v-bind="slotProps" />
      </ContextMenuPrimitive.Popup>
    </ContextMenuPrimitive.Positioner>
  </ContextMenuPrimitive.Portal>
</template>
