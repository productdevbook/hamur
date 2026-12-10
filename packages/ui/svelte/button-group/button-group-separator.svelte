<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { buttonGroupSeparatorClassName } from '../../styles/button-group.ts'
  import { cn } from '../../styles/utils.ts'
  import { Separator } from '../separator'

  let {
    ref = $bindable(null),
    class: className,
    orientation = 'vertical',
    ...restProps
  }: ComponentProps<typeof Separator> = $props()
</script>

<Separator
  bind:ref
  data-slot="button-group-separator"
  {orientation}
  class={cn(buttonGroupSeparatorClassName, className)}
  {...restProps}
/>
