<script setup lang="ts">
import { ref } from 'vue'
import { ProgressGroup } from '@hamur/ui-vue/progress-group'

const folders = ['Photos', 'Documents']
const value = ref<number[] | null>(null)
</script>

<template>
  <div class="stack">
    <ProgressGroup.Root class="range" :value="value">
      <div class="range-head">
        <ProgressGroup.Label>Backing up</ProgressGroup.Label>
        <ProgressGroup.Value class="muted" />
      </div>
      <ProgressGroup.Track class="range-track range-group-track">
        <ProgressGroup.Indicator
          v-for="(folder, index) in folders"
          :key="folder"
          class="range-group-fill"
          :index="index"
        />
      </ProgressGroup.Track>
      <div class="range-group-legend">
        <ProgressGroup.Item
          v-for="(folder, index) in folders"
          :key="folder"
          class="range-group-item"
          :index="index"
        >
          <ProgressGroup.ItemLabel>{{ folder }}</ProgressGroup.ItemLabel>
          <ProgressGroup.ItemValue class="muted" />
        </ProgressGroup.Item>
      </div>
    </ProgressGroup.Root>
    <div class="row">
      <button type="button" class="button" @click="value = [30, 20]">Finish scanning</button>
      <button type="button" class="button" @click="value = null">Scan again</button>
    </div>
  </div>
</template>
