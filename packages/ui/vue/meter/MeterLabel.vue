<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Meter as MeterPrimitive } from '@hamur/ui-vue/meter'
import { meterLabelClassName } from '../../styles/meter.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MeterPrimitive.Label data-slot="meter-label" :class="cn(meterLabelClassName, props.class)">
    <slot />
  </MeterPrimitive.Label>
</template>
