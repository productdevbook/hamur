<script setup lang="ts">
import { SegmentGroup } from '@hamur/ui-vue/segment-group'

const densities = [
  { value: 'compact', label: 'Compact' },
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'spacious', label: 'Spacious' },
]
</script>

<template>
  <SegmentGroup.Root
    class="segment-group"
    aria-label="Row density"
    orientation="vertical"
    default-value="comfortable"
  >
    <SegmentGroup.Indicator class="segment-group-indicator" />
    <SegmentGroup.Item
      v-for="density in densities"
      :key="density.value"
      class="segment-group-item"
      :value="density.value"
    >
      {{ density.label }}
    </SegmentGroup.Item>
  </SegmentGroup.Root>
</template>
