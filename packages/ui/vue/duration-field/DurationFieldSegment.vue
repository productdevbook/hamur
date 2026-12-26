<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DurationField as DurationFieldPrimitive } from '@hamur/ui-vue/duration-field'
import { durationFieldSegmentClassName } from '../../styles/duration-field.ts'
import { cn } from '../../styles/utils.ts'

type Segment = InstanceType<typeof DurationFieldPrimitive.Segment>['$props']['segment']

const props = defineProps<{ class?: HTMLAttributes['class']; segment: Segment }>()
</script>

<template>
  <DurationFieldPrimitive.Segment
    data-slot="duration-field-segment"
    :segment="props.segment"
    :class="cn(durationFieldSegmentClassName, props.class)"
  />
</template>
