<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateField as DateFieldPrimitive } from '@hamur/ui-vue/date-field'
import { dateFieldSegmentClassName } from '../../styles/date-field.ts'
import { cn } from '../../styles/utils.ts'

type Segment = InstanceType<typeof DateFieldPrimitive.Segment>['$props']['segment']

// `segment` is declared because the Base UI part requires it; the rest falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; segment: Segment }>()
</script>

<template>
  <DateFieldPrimitive.Segment
    data-slot="date-field-segment"
    :segment="props.segment"
    :class="cn(dateFieldSegmentClassName, props.class)"
  />
</template>
