<script lang="ts" module>
  import { separatorClassName } from '../../styles/separator.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Separator as SeparatorPrimitive, type SeparatorProps } from '@hamur/ui-svelte/separator'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    orientation = 'horizontal',
    ...restProps
  }: SeparatorProps & { class?: ClassValue } = $props()
</script>

<SeparatorPrimitive
  bind:ref
  data-slot="separator"
  {orientation}
  class={cn(separatorClassName, className)}
  {...restProps}
/>
