<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { ColorFormat, WorkingColor } from '@hamur/ui-core'
  import { getColorPickerModelOf, getColorPickerValueText } from '@hamur/ui-dom/color-picker'
  import { useSelect } from '../internals/primitive.svelte'
  import { useColorPickerInstance } from './colorPickerParts.svelte'

  let {
    children,
    format,
  }: {
    children?: Snippet<[value: string | null, color: WorkingColor]> | undefined
    format?: ColorFormat | undefined
  } = $props()
  const instance = useColorPickerInstance()
  const model = useSelect(instance, getColorPickerModelOf as never)
  const shown = $derived.by(() => {
    void model.value
    return getColorPickerValueText(instance, format)
  })
</script>

{#if children}{@render children(shown.value, shown.color)}{:else}{shown.text}{/if}
