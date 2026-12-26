<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { SaveBar as SaveBarPrimitive, type SaveBarStatusProps } from '@hamur/ui-svelte/save-bar'
  import { saveBarStatusClassName } from '../../styles/save-bar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SaveBarStatusProps & { ref?: HTMLDivElement | null; class?: ClassValue } = $props()
</script>

<SaveBarPrimitive.Status
  bind:ref
  data-slot="save-bar-status"
  class={cn(saveBarStatusClassName, className)}
  {...restProps}
/>
