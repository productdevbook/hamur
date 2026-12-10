<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MeterGroup as MeterGroupPrimitive } from '@hamur/ui-vue/meter-group'
import { meterGroupTrackClassName } from '../../styles/meter-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MeterGroupPrimitive.Track
    data-slot="meter-group-track"
    :class="cn(meterGroupTrackClassName, props.class)"
  >
    <slot />
  </MeterGroupPrimitive.Track>
</template>
