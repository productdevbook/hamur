<script setup lang="ts">
import {
  SegmentGroup,
  SegmentGroupIndicator,
  SegmentGroupItem,
} from '@/components/ui/segment-group'

const views = ['Day', 'Week', 'Month']
</script>

<template>
  <SegmentGroup aria-label="View" default-value="week">
    <SegmentGroupIndicator />
    <SegmentGroupItem v-for="view in views" :key="view" :value="view.toLowerCase()">
      {{ view }}
    </SegmentGroupItem>
  </SegmentGroup>
</template>
