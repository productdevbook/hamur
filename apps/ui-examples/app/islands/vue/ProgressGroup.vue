<script setup lang="ts">
import { ref } from 'vue'
import { ProgressGroup } from '@hamur/ui-vue/progress-group'
import { play } from './_play'

const stages = ['Upload', 'Process', 'Publish']
const steps = [
  [20, 0, 0],
  [40, 0, 0],
  [40, 20, 0],
  [40, 35, 0],
  [40, 35, 15],
  [40, 35, 25],
]
const step = ref(0)
</script>

<template>
  <div class="stack">
    <ProgressGroup.Root class="range" :value="steps[step]" v-bind="play('Root')">
      <div class="range-head">
        <ProgressGroup.Label v-bind="play('Label')">Publishing the video</ProgressGroup.Label>
        <ProgressGroup.Value class="muted" v-bind="play('Value')" />
      </div>
      <ProgressGroup.Track class="range-track range-group-track" v-bind="play('Track')">
        <ProgressGroup.Indicator
          v-for="(stage, index) in stages"
          :key="stage"
          class="range-group-fill"
          :index="index"
          v-bind="play('Indicator')"
        />
      </ProgressGroup.Track>
      <div class="range-group-legend">
        <ProgressGroup.Item
          v-for="(stage, index) in stages"
          :key="stage"
          class="range-group-item"
          :index="index"
          v-bind="play('Item')"
        >
          <ProgressGroup.ItemLabel v-bind="play('ItemLabel')">{{ stage }}</ProgressGroup.ItemLabel>
          <ProgressGroup.ItemValue class="muted" v-bind="play('ItemValue')" />
        </ProgressGroup.Item>
      </div>
    </ProgressGroup.Root>
    <div class="row">
      <button type="button" class="button" @click="step = Math.min(steps.length - 1, step + 1)">
        Next step
      </button>
      <button type="button" class="button" @click="step = 0">Reset</button>
    </div>
  </div>
</template>
