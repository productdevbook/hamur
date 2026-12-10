<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Meter as MeterPrimitive } from '@hamur/ui-vue/meter'
import { meterIndicatorClassName } from '../../styles/meter.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MeterPrimitive.Indicator
    data-slot="meter-indicator"
    :class="cn(meterIndicatorClassName, props.class)"
  />
</template>
