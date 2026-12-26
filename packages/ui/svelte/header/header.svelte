<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Header as HeaderPrimitive, type HeaderRootProps } from '@hamur/ui-svelte/header'
  import { headerClassName } from '../../styles/header.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: HeaderRootProps & { class?: ClassValue } = $props()
</script>

<HeaderPrimitive.Root
  bind:ref
  data-slot="header"
  class={cn(headerClassName, className)}
  {...restProps}
/>
