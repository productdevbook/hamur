<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import {
  dropdownMenuContentClassName,
  dropdownMenuContentPositionerClassName,
} from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

// The positioning props go to the positioner; every other attribute to the popup.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    positionerProps?: Pick<
      InstanceType<typeof MenuPrimitive.Positioner>['$props'],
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
  { side: 'bottom', sideOffset: 4, align: 'start', alignOffset: 0 },
)
</script>

<template>
  <MenuPrimitive.Portal>
    <MenuPrimitive.Positioner
      :class="dropdownMenuContentPositionerClassName"
      :align="align"
      :align-offset="alignOffset"
      :side="side"
      :side-offset="sideOffset"
      v-bind="props.positionerProps"
    >
      <MenuPrimitive.Popup
        v-slot="slotProps"
        data-slot="dropdown-menu-content"
        :class="cn(dropdownMenuContentClassName, props.class)"
        v-bind="$attrs"
      >
        <slot v-bind="slotProps" />
      </MenuPrimitive.Popup>
    </MenuPrimitive.Positioner>
  </MenuPrimitive.Portal>
</template>
