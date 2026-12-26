<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import {
  comboboxContentClassName,
  comboboxContentPositionerClassName,
} from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'

// The positioning props go to the positioner; every other attribute to the popup.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    positionerProps?: Pick<
      InstanceType<typeof ComboboxPrimitive.Positioner>['$props'],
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
    /**
     * The chips to position against: an element or a component instance (as a template ref holds
     * it, read as its `$el`), or a ref holding either (`useComboboxAnchor`).
     */
    anchor?:
      | Element
      | { $el: Element | null }
      | null
      | { value: Element | { $el: Element | null } | null }
      | (() => Element | { $el: Element | null } | null)
  }>(),
  { side: 'bottom', sideOffset: 6, align: 'start', alignOffset: 0, anchor: undefined },
)
</script>

<template>
  <ComboboxPrimitive.Portal>
    <ComboboxPrimitive.Positioner
      :side="side"
      :side-offset="sideOffset"
      :align="align"
      :align-offset="alignOffset"
      :anchor="anchor"
      :class="comboboxContentPositionerClassName"
      v-bind="props.positionerProps"
    >
      <ComboboxPrimitive.Popup
        data-slot="combobox-content"
        :data-chips="!!(positionerProps?.anchor ?? anchor)"
        :class="cn(comboboxContentClassName, props.class)"
        v-bind="$attrs"
      >
        <slot />
      </ComboboxPrimitive.Popup>
    </ComboboxPrimitive.Positioner>
  </ComboboxPrimitive.Portal>
</template>
