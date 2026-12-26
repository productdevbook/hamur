<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    BottomNavigation as BottomNavigationPrimitive,
    type BottomNavigationIconProps,
  } from '@hamur/ui-svelte/bottom-navigation'
  import { bottomNavigationIconClassName } from '../../styles/bottom-navigation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BottomNavigationIconProps & { class?: ClassValue } = $props()
</script>

<BottomNavigationPrimitive.Icon
  bind:ref
  data-slot="bottom-navigation-item-icon"
  class={cn(bottomNavigationIconClassName, className)}
  {...restProps}
/>
