<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Select as SelectPrimitive } from '@hamur/ui-vue/select'
import { selectContentClassName, selectContentPositionerClassName } from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'
import SelectScrollDownButton from './SelectScrollDownButton.vue'
import SelectScrollUpButton from './SelectScrollUpButton.vue'

// The positioning props go to the positioner; every other attribute to the popup.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    positionerProps?: Pick<
      InstanceType<typeof SelectPrimitive.Positioner>['$props'],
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
    alignItemWithTrigger?: boolean
  }>(),
  { side: 'bottom', sideOffset: 4, align: 'center', alignOffset: 0, alignItemWithTrigger: true },
)
</script>

<template>
  <SelectPrimitive.Portal>
    <SelectPrimitive.Positioner
      :side="side"
      :side-offset="sideOffset"
      :align="align"
      :align-offset="alignOffset"
      :align-item-with-trigger="alignItemWithTrigger"
      :class="selectContentPositionerClassName"
      v-bind="props.positionerProps"
    >
      <SelectPrimitive.Popup
        data-slot="select-content"
        :data-align-trigger="alignItemWithTrigger"
        :class="cn(selectContentClassName, props.class)"
        v-bind="$attrs"
      >
        <SelectScrollUpButton />
        <SelectPrimitive.List>
          <slot />
        </SelectPrimitive.List>
        <SelectScrollDownButton />
      </SelectPrimitive.Popup>
    </SelectPrimitive.Positioner>
  </SelectPrimitive.Portal>
</template>
