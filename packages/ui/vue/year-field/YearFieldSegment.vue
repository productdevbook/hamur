<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearField as YearFieldPrimitive } from '@hamur/ui-vue/year-field'
import { yearFieldSegmentClassName } from '../../styles/year-field.ts'
import { cn } from '../../styles/utils.ts'

type Segment = InstanceType<typeof YearFieldPrimitive.Segment>['$props']['segment']

// `segment` is declared because the Base UI part requires it; the rest falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; segment: Segment }>()
</script>

<template>
  <YearFieldPrimitive.Segment
    data-slot="year-field-segment"
    :segment="props.segment"
    :class="cn(yearFieldSegmentClassName, props.class)"
  />
</template>
