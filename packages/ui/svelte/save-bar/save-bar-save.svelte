<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { SaveBar as SaveBarPrimitive, type SaveBarSaveProps } from '@hamur/ui-svelte/save-bar'
  import { saveBarSaveClassName } from '../../styles/save-bar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SaveBarSaveProps & { ref?: HTMLButtonElement | null; class?: ClassValue } = $props()
</script>

<SaveBarPrimitive.Save
  bind:ref
  data-slot="save-bar-save"
  class={cn(saveBarSaveClassName, className)}
  {...restProps}
/>
