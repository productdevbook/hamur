<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    BottomNavigation as BottomNavigationPrimitive,
    type BottomNavigationRootProps,
  } from '@hamur/ui-svelte/bottom-navigation'
  import { bottomNavigationClassName } from '../../styles/bottom-navigation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BottomNavigationRootProps & { class?: ClassValue } = $props()
</script>

<BottomNavigationPrimitive.Root
  bind:ref
  data-slot="bottom-navigation"
  class={cn(bottomNavigationClassName, className)}
  {...restProps}
/>
