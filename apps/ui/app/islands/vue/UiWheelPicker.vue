<script setup lang="ts">
import {
  WheelPicker,
  WheelPickerColumn,
  WheelPickerColumnLabel,
  WheelPickerIndicator,
  WheelPickerItem,
} from '@hamur/ui/vue/wheel-picker'
const hours = ['07', '08', '09', '10', '11', '12', '13']
const minutes = ['00', '10', '20', '30', '40', '50']
</script>

<template>
  <WheelPicker aria-label="Start time" class="w-56 max-w-full">
    <div class="flex">
      <WheelPickerColumnLabel>Hour</WheelPickerColumnLabel>
      <WheelPickerColumnLabel>Minute</WheelPickerColumnLabel>
    </div>
    <div class="relative flex">
      <WheelPickerIndicator />
      <WheelPickerColumn
        render-before-hydration
        :items="hours"
        default-value="10"
        v-slot="{ item }"
      >
        <WheelPickerItem :value="item">{{ item }}</WheelPickerItem>
      </WheelPickerColumn>
      <WheelPickerColumn
        render-before-hydration
        :items="minutes"
        default-value="30"
        v-slot="{ item }"
      >
        <WheelPickerItem :value="item">{{ item }}</WheelPickerItem>
      </WheelPickerColumn>
    </div>
  </WheelPicker>
</template>
