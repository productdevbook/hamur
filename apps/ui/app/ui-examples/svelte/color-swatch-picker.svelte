<script lang="ts">
  import {
    ColorSwatchPicker,
    ColorSwatchPickerItem,
  } from '#lib/components/ui/color-swatch-picker/index.js'

  const colors = ['#ef4444', '#f59e0b', '#22c55e', '#3366ff', '#8b5cf6', '#ec4899']
</script>

<!-- shadcn has no ColorSwatchPicker; the content follows the headless ColorSwatchPicker's demo. -->
<ColorSwatchPicker aria-label="Palette" defaultValue="#3366ff">
  {#each colors as color (color)}
    <ColorSwatchPickerItem value={color} />
  {/each}
</ColorSwatchPicker>
