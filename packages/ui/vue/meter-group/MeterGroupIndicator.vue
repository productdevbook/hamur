<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MeterGroup as MeterGroupPrimitive } from '@hamur/ui-vue/meter-group'
import { meterGroupIndicatorClassName } from '../../styles/meter-group.ts'
import { cn } from '../../styles/utils.ts'

// `index` is declared because the Base UI part requires it.
const props = defineProps<{ class?: HTMLAttributes['class']; index: number }>()
</script>

<template>
  <MeterGroupPrimitive.Indicator
    :index="index"
    data-slot="meter-group-indicator"
    :class="cn(meterGroupIndicatorClassName, props.class)"
  />
</template>
