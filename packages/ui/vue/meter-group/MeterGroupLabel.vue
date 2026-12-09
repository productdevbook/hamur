<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MeterGroup as MeterGroupPrimitive } from '@hamur/ui-vue/meter-group'
import { meterGroupLabelClassName } from '../../styles/meter-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MeterGroupPrimitive.Label
    data-slot="meter-group-label"
    :class="cn(meterGroupLabelClassName, props.class)"
  >
    <slot />
  </MeterGroupPrimitive.Label>
</template>
