<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthField as MonthFieldPrimitive } from '@hamur/ui-vue/month-field'
import { monthFieldSegmentClassName } from '../../styles/month-field.ts'
import { cn } from '../../styles/utils.ts'

type Segment = InstanceType<typeof MonthFieldPrimitive.Segment>['$props']['segment']

// `segment` is declared because the Base UI part requires it; the rest falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; segment: Segment }>()
</script>

<template>
  <MonthFieldPrimitive.Segment
    data-slot="month-field-segment"
    :segment="props.segment"
    :class="cn(monthFieldSegmentClassName, props.class)"
  />
</template>
