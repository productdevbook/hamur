<script lang="ts" module>
  import { colorSwatchClassName } from '../../styles/color-swatch.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ColorSwatch as ColorSwatchPrimitive,
    type ColorSwatchRootProps,
  } from '@hamur/ui-svelte/color-swatch'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorSwatchRootProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ColorSwatchPrimitive.Root
  bind:ref
  data-slot="color-swatch"
  class={cn(colorSwatchClassName, className)}
  {...restProps}
/>
