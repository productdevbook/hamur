<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { SaveBar as SaveBarPrimitive, type SaveBarDiscardProps } from '@hamur/ui-svelte/save-bar'
  import { saveBarDiscardClassName } from '../../styles/save-bar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SaveBarDiscardProps & { ref?: HTMLButtonElement | null; class?: ClassValue } = $props()
</script>

<SaveBarPrimitive.Discard
  bind:ref
  data-slot="save-bar-discard"
  class={cn(saveBarDiscardClassName, className)}
  {...restProps}
/>
