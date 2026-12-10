<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateTimeField as DateTimeFieldPrimitive } from '@hamur/ui-vue/date-time-field'
import { dateTimeFieldSegmentClassName } from '../../styles/date-time-field.ts'
import { cn } from '../../styles/utils.ts'

type Segment = InstanceType<typeof DateTimeFieldPrimitive.Segment>['$props']['segment']

// `segment` is declared because the Base UI part requires it; the rest falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; segment: Segment }>()
</script>

<template>
  <DateTimeFieldPrimitive.Segment
    data-slot="date-time-field-segment"
    :segment="props.segment"
    :class="cn(dateTimeFieldSegmentClassName, props.class)"
  />
</template>
