<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { SaveBar as SaveBarPrimitive, type SaveBarBarProps } from '@hamur/ui-svelte/save-bar'
  import { saveBarBarClassName } from '../../styles/save-bar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SaveBarBarProps & { class?: ClassValue } = $props()
</script>

<SaveBarPrimitive.Bar
  bind:ref
  data-slot="save-bar-bar"
  class={cn(saveBarBarClassName, className)}
  {...restProps}
/>
