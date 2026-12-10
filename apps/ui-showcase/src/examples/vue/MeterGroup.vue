<script setup lang="ts">
import { ref } from 'vue'
import { MeterGroup } from '@hamur/ui-vue/meter-group'
import { play } from '../play'

const kinds = ['Apps', 'Photos', 'System']
const value = ref([20, 35, 12])
const changePhotos = (by: number) => {
  const [apps, photos, system] = value.value
  value.value = [apps, Math.max(0, Math.min(100 - apps - system, photos + by)), system]
}
</script>

<template>
  <div class="stack">
    <MeterGroup.Root class="range" :value="value" v-bind="play('Root')">
      <div class="range-head">
        <MeterGroup.Label v-bind="play('Label')">Storage used</MeterGroup.Label>
        <MeterGroup.Value class="muted" v-bind="play('Value')" />
      </div>
      <MeterGroup.Track class="range-track range-group-track" v-bind="play('Track')">
        <MeterGroup.Indicator
          v-for="(kind, index) in kinds"
          :key="kind"
          class="range-group-fill"
          :index="index"
          v-bind="play('Indicator')"
        />
      </MeterGroup.Track>
      <div class="range-group-legend">
        <MeterGroup.Item
          v-for="(kind, index) in kinds"
          :key="kind"
          class="range-group-item"
          :index="index"
          v-bind="play('Item')"
        >
          <MeterGroup.ItemLabel v-bind="play('ItemLabel')">{{ kind }}</MeterGroup.ItemLabel>
          <MeterGroup.ItemValue class="muted" v-bind="play('ItemValue')" />
        </MeterGroup.Item>
      </div>
    </MeterGroup.Root>
    <div class="row">
      <button type="button" class="button" @click="changePhotos(-10)">Delete photos</button>
      <button type="button" class="button" @click="changePhotos(10)">Import photos</button>
    </div>
  </div>
</template>
