<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Meter as MeterPrimitive } from '@hamur/ui-vue/meter'
import { meterTrackClassName } from '../../styles/meter.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MeterPrimitive.Track data-slot="meter-track" :class="cn(meterTrackClassName, props.class)">
    <slot />
  </MeterPrimitive.Track>
</template>
