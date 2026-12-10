<script setup lang="ts">
import { ref } from 'vue'
import { ColorPicker } from '@hamur/ui-vue/color-picker'

const committed = ref<string | null>('#6699cc')
</script>

<template>
  <div class="stack">
    <ColorPicker.Root
      class="color-picker"
      aria-label="Background"
      default-value="#6699cc"
      @value-committed="(value: string | null) => (committed = value)"
    >
      <ColorPicker.Area class="color-picker-area">
        <ColorPicker.AreaThumb class="color-picker-thumb" />
      </ColorPicker.Area>
      <ColorPicker.ChannelSlider channel="hue" class="color-picker-slider">
        <ColorPicker.ChannelSliderThumb class="color-picker-thumb" />
      </ColorPicker.ChannelSlider>
      <div class="color-picker-row">
        <ColorPicker.Swatch class="color-swatch" />
        <ColorPicker.Input class="input color-picker-input" />
        <ColorPicker.EyeDropper class="button color-picker-eye-dropper">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M10.5 2.5l3 3M9 4l3 3-6.5 6.5H3v-3z" />
          </svg>
        </ColorPicker.EyeDropper>
      </div>
    </ColorPicker.Root>
    <p class="muted">Committed: {{ committed ?? 'none' }}</p>
  </div>
</template>
