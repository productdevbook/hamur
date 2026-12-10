<script setup lang="ts">
import { ColorPicker } from '@hamur/ui-vue/color-picker'
import { ColorSwatchPicker } from '@hamur/ui-vue/color-swatch-picker'
import { Field } from '@hamur/ui-vue/field'
import { play } from './_play'

const presets = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#0090ff', '#8e4ec6']
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Accent color</Field.Label>
    <ColorPicker.Root class="color-picker-row" default-value="#6699cc" v-bind="play('Root')">
      <ColorPicker.Trigger class="button color-picker-trigger" v-bind="play('Trigger')">
        <ColorPicker.Swatch class="color-swatch" v-bind="play('Swatch')" />
      </ColorPicker.Trigger>
      <ColorPicker.Value class="color-picker-value" v-bind="play('Value')" />
      <ColorPicker.Portal v-bind="play('Portal')">
        <ColorPicker.Positioner :side-offset="8" v-bind="play('Positioner')">
          <ColorPicker.Popup class="popover color-picker-popup" v-bind="play('Popup')">
            <ColorPicker.Area class="color-picker-area" v-bind="play('Area')">
              <ColorPicker.AreaThumb class="color-picker-thumb" v-bind="play('AreaThumb')" />
            </ColorPicker.Area>
            <ColorPicker.ChannelSlider
              channel="hue"
              class="color-picker-slider"
              v-bind="play('ChannelSlider')"
            >
              <ColorPicker.ChannelSliderThumb
                class="color-picker-thumb"
                v-bind="play('ChannelSliderThumb')"
              />
            </ColorPicker.ChannelSlider>
            <ColorPicker.ChannelSlider
              channel="alpha"
              class="color-picker-slider color-picker-alpha"
              v-bind="play('ChannelSlider')"
            >
              <ColorPicker.ChannelSliderThumb
                class="color-picker-thumb"
                v-bind="play('ChannelSliderThumb')"
              />
            </ColorPicker.ChannelSlider>
            <ColorPicker.Input class="input color-picker-input" v-bind="play('Input')" />
            <ColorSwatchPicker.Root class="color-swatch-picker" aria-label="Presets">
              <ColorSwatchPicker.Item
                v-for="color in presets"
                :key="color"
                :value="color"
                class="color-swatch-picker-item"
              />
            </ColorSwatchPicker.Root>
            <ColorPicker.Close class="button" v-bind="play('Close')">Done</ColorPicker.Close>
          </ColorPicker.Popup>
        </ColorPicker.Positioner>
      </ColorPicker.Portal>
    </ColorPicker.Root>
  </Field.Root>
</template>
