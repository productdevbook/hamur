<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeField as TimeFieldPrimitive } from '@hamur/ui-vue/time-field'
import { timeFieldSegmentClassName } from '../../styles/time-field.ts'
import { cn } from '../../styles/utils.ts'

type Segment = InstanceType<typeof TimeFieldPrimitive.Segment>['$props']['segment']

// `segment` is declared because the Base UI part requires it; the rest falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; segment: Segment }>()
</script>

<template>
  <TimeFieldPrimitive.Segment
    data-slot="time-field-segment"
    :segment="props.segment"
    :class="cn(timeFieldSegmentClassName, props.class)"
  />
</template>
