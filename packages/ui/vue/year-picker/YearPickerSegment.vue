<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearPicker as YearPickerPrimitive } from '@hamur/ui-vue/year-picker'
import { yearPickerSegmentClassName } from '../../styles/year-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  segment: InstanceType<typeof YearPickerPrimitive.Segment>['$props']['segment']
}>()
</script>

<template>
  <YearPickerPrimitive.Segment
    :segment="segment"
    data-slot="year-picker-segment"
    :class="cn(yearPickerSegmentClassName, props.class)"
  />
</template>
