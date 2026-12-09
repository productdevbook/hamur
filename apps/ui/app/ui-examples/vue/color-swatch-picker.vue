<script setup lang="ts">
import { ColorSwatchPicker, ColorSwatchPickerItem } from '@/components/ui/color-swatch-picker'

const colors = ['#ef4444', '#f59e0b', '#22c55e', '#3366ff', '#8b5cf6', '#ec4899']
</script>

<!-- shadcn has no ColorSwatchPicker; the content follows the headless ColorSwatchPicker's demo. -->
<template>
  <ColorSwatchPicker aria-label="Palette" default-value="#3366ff">
    <ColorSwatchPickerItem v-for="color in colors" :key="color" :value="color" />
  </ColorSwatchPicker>
</template>
