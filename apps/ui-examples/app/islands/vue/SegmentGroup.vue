<script setup lang="ts">
import { SegmentGroup } from '@hamur/ui-vue/segment-group'
import { play } from './_play'

const views = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]
</script>

<template>
  <div>
    <h3 id="segment-group-view" class="segment-group-heading">View</h3>
    <SegmentGroup.Root
      class="segment-group"
      aria-labelledby="segment-group-view"
      default-value="week"
      v-bind="play('Root')"
    >
      <SegmentGroup.Indicator class="segment-group-indicator" v-bind="play('Indicator')" />
      <SegmentGroup.Item
        v-for="view in views"
        :key="view.value"
        class="segment-group-item"
        :value="view.value"
        v-bind="play('Item')"
      >
        {{ view.label }}
      </SegmentGroup.Item>
    </SegmentGroup.Root>
  </div>
</template>
