<script setup lang="ts">
import { ref } from 'vue'
import { ColorPicker } from '@hamur/ui-vue/color-picker'
import { Toggle } from '@hamur/ui-vue/toggle'
import { ToggleGroup } from '@hamur/ui-vue/toggle-group'

type Format = 'hex' | 'rgb' | 'hsl'

const channels = [
  { channel: 'red', short: 'R' },
  { channel: 'green', short: 'G' },
  { channel: 'blue', short: 'B' },
] as const
const format = ref<Format>('hex')
</script>

<template>
  <ColorPicker.Root
    class="color-picker"
    aria-label="Text color"
    default-value="#6699cc"
    :format="format"
  >
    <ToggleGroup
      class="toggle-group"
      aria-label="Format"
      :value="[format]"
      @value-change="(next: string[]) => (format = (next[0] as Format | undefined) ?? format)"
    >
      <Toggle class="toggle" value="hex">Hex</Toggle>
      <Toggle class="toggle" value="rgb">RGB</Toggle>
      <Toggle class="toggle" value="hsl">HSL</Toggle>
    </ToggleGroup>
    <div class="color-picker-channels">
      <div v-for="item in channels" :key="item.channel" class="color-picker-channel">
        <span aria-hidden="true">{{ item.short }}</span>
        <ColorPicker.ChannelInput :channel="item.channel" class="input" />
      </div>
    </div>
    <div class="color-picker-row">
      <ColorPicker.Swatch class="color-swatch" />
      <ColorPicker.Input class="input color-picker-input" />
    </div>
  </ColorPicker.Root>
</template>
