<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Meter as MeterPrimitive } from '@hamur/ui-vue/meter'
import { meterClassName } from '../../styles/meter.ts'
import { cn } from '../../styles/utils.ts'
import MeterIndicator from './MeterIndicator.vue'
import MeterTrack from './MeterTrack.vue'

// No shadcn item: one name per Base UI part (BN-331, question 10), laid out as base-vega's
// Progress: the root renders its slot (a label, a value) and then the track and indicator.
// `value` is declared because the Base UI root requires it (as React passes it); every other
// Base UI prop falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: number }>()
</script>

<template>
  <MeterPrimitive.Root :value="value" data-slot="meter" :class="cn(meterClassName, props.class)">
    <slot />
    <MeterTrack>
      <MeterIndicator />
    </MeterTrack>
  </MeterPrimitive.Root>
</template>
