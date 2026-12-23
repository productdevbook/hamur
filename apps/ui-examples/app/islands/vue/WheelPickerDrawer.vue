<script setup lang="ts">
import { ref } from 'vue'
import { Drawer } from '@hamur/ui-vue/drawer'
import { WheelPicker } from '@hamur/ui-vue/wheel-picker'
import { play } from './_play'

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'))
const MINUTES = Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, '0'))

const hour = ref('09')
const minute = ref('30')
</script>

<template>
  <Drawer.Root>
    <Drawer.Trigger class="button">Alarm at {{ hour }}:{{ minute }}</Drawer.Trigger>
    <Drawer.Portal>
      <Drawer.Backdrop class="wheel-picker-backdrop" />
      <Drawer.Viewport class="wheel-picker-viewport">
        <Drawer.Popup class="wheel-picker-popup">
          <div class="wheel-picker-handle" />
          <Drawer.Content class="wheel-picker-sheet">
            <Drawer.Title class="wheel-picker-title">Alarm time</Drawer.Title>
            <WheelPicker.Root class="wheel-picker" aria-label="Alarm time" v-bind="play('Root')">
              <div class="wheel-picker-labels">
                <WheelPicker.ColumnLabel class="wheel-picker-label" v-bind="play('ColumnLabel')"
                  >Hour</WheelPicker.ColumnLabel
                >
                <WheelPicker.ColumnLabel class="wheel-picker-label" v-bind="play('ColumnLabel')"
                  >Minute</WheelPicker.ColumnLabel
                >
              </div>
              <div class="wheel-picker-columns">
                <WheelPicker.Indicator class="wheel-picker-indicator" v-bind="play('Indicator')" />
                <WheelPicker.Column
                  class="wheel-picker-column"
                  :items="HOURS"
                  :value="hour"
                  @value-change="(next: unknown) => (hour = next as string)"
                  v-bind="play('Column')"
                  v-slot="{ item }"
                >
                  <WheelPicker.Item :value="item" class="wheel-picker-item" v-bind="play('Item')">{{
                    item
                  }}</WheelPicker.Item>
                </WheelPicker.Column>
                <WheelPicker.Column
                  class="wheel-picker-column"
                  :items="MINUTES"
                  :value="minute"
                  @value-change="(next: unknown) => (minute = next as string)"
                  v-bind="play('Column')"
                  v-slot="{ item }"
                >
                  <WheelPicker.Item :value="item" class="wheel-picker-item" v-bind="play('Item')">{{
                    item
                  }}</WheelPicker.Item>
                </WheelPicker.Column>
              </div>
            </WheelPicker.Root>
            <div class="wheel-picker-actions">
              <Drawer.Close class="button">Done</Drawer.Close>
            </div>
          </Drawer.Content>
        </Drawer.Popup>
      </Drawer.Viewport>
    </Drawer.Portal>
  </Drawer.Root>
</template>
