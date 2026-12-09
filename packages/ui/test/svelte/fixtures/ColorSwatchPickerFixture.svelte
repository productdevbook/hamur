<script lang="ts">
  import { ColorSwatchPicker, ColorSwatchPickerItem } from '../../../svelte/color-swatch-picker'

  let { class: className }: { class?: string } = $props()
  const colors = ['#ef4444', '#22c55e', '#3366ff']
</script>

<ColorSwatchPicker aria-label="Palette" defaultValue="#22c55e" class={className}>
  {#each colors as color (color)}
    <ColorSwatchPickerItem value={color} />
  {/each}
</ColorSwatchPicker>
