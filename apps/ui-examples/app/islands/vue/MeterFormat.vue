<script setup lang="ts">
import { Meter } from '@hamur/ui-vue/meter'
import { play } from './_play'

const celsius: Intl.NumberFormatOptions = { style: 'unit', unit: 'celsius' }
const dollars: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}
</script>

<template>
  <div class="stack">
    <Meter.Root
      class="range"
      aria-label="Room temperature"
      :value="21"
      :min="10"
      :max="30"
      locale="en-US"
      :format="celsius"
      v-bind="play('Root')"
    >
      <div class="range-head">
        <Meter.Label v-bind="play('Label')">Room temperature</Meter.Label>
        <Meter.Value class="muted" v-bind="play('Value')" />
      </div>
      <Meter.Track class="range-track" v-bind="play('Track')">
        <Meter.Indicator class="range-fill" v-bind="play('Indicator')" />
      </Meter.Track>
    </Meter.Root>
    <Meter.Root
      class="range"
      aria-label="Budget spent"
      :value="340"
      :max="500"
      locale="en-US"
      :format="dollars"
      v-bind="play('Root')"
    >
      <div class="range-head">
        <Meter.Label v-bind="play('Label')">Budget spent</Meter.Label>
        <Meter.Value class="muted" v-bind="play('Value')" />
      </div>
      <Meter.Track class="range-track" v-bind="play('Track')">
        <Meter.Indicator class="range-fill" v-bind="play('Indicator')" />
      </Meter.Track>
    </Meter.Root>
  </div>
</template>
