<script lang="ts">
import { createColorMode, useColorMode, type ColorModePreference } from '@hamur/ui-vue/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-segment', darkClass: null })
</script>

<script setup lang="ts">
import { SegmentGroup } from '@hamur/ui-vue/segment-group'

const choices: { value: ColorModePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]
const { preference, mode, forced, setPreference } = useColorMode(colorMode)
</script>

<template>
  <div class="stack">
    <SegmentGroup.Root
      class="segment-group"
      aria-label="Color mode"
      :value="mode ? preference : null"
      :disabled="forced"
      @value-change="setPreference"
    >
      <SegmentGroup.Indicator class="segment-group-indicator" />
      <SegmentGroup.Item
        v-for="choice in choices"
        :key="choice.value"
        class="segment-group-item"
        :value="choice.value"
      >
        {{ choice.label }}
      </SegmentGroup.Item>
    </SegmentGroup.Root>
    <p class="color-mode-card" :data-mode="mode">
      {{ mode ? `Showing ${mode} mode` : 'Waiting for the system setting' }}
    </p>
  </div>
</template>
