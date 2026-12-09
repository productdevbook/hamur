<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MeterGroup as MeterGroupPrimitive } from '@hamur/ui-vue/meter-group'
import { meterGroupItemLabelClassName } from '../../styles/meter-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MeterGroupPrimitive.ItemLabel
    data-slot="meter-group-item-label"
    :class="cn(meterGroupItemLabelClassName, props.class)"
  >
    <slot />
  </MeterGroupPrimitive.ItemLabel>
</template>
