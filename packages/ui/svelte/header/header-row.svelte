<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Header as HeaderPrimitive, type HeaderRowProps } from '@hamur/ui-svelte/header'
  import { headerRowClassName } from '../../styles/header.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: HeaderRowProps & { class?: ClassValue } = $props()
</script>

<HeaderPrimitive.Row
  bind:ref
  data-slot="header-row"
  class={cn(headerRowClassName, className)}
  {...restProps}
/>
