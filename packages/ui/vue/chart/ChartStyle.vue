<script setup lang="ts">
import { h } from 'vue'
import { ChartNodes, THEMES, type ChartConfig } from './ChartContainer.vue'

const props = defineProps<{ id: string; config: ChartConfig }>()

// The `<style>` of the series colours, made with `h` (a template cannot hold a `<style>`), or
// none. A series without `color` or `theme` takes the next of the five chart tokens.
function style() {
  const colorConfig = Object.entries(props.config).map(([key, itemConfig], position) => [
    key,
    itemConfig.theme ??
      itemConfig.color ??
      (position < 5 ? `var(--chart-${position + 1})` : undefined),
  ]) as [string, string | Record<keyof typeof THEMES, string> | undefined][]

  if (!colorConfig.some(([, color]) => color)) {
    return null
  }

  return h('style', {
    innerHTML: Object.entries(THEMES)
      .map(
        ([theme, prefix]) => `
${prefix} [data-chart=${props.id}] {
${colorConfig
  .map(([key, color]) => {
    const value = typeof color === 'object' ? color[theme as keyof typeof THEMES] : color
    return value ? `  --color-${key}: ${value};` : null
  })
  .filter(Boolean)
  .join('\n')}
}
`,
      )
      .join('\n'),
  })
}
</script>

<template>
  <ChartNodes :nodes="style()" />
</template>
