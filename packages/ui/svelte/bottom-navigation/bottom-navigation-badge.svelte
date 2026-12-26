<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    BottomNavigation as BottomNavigationPrimitive,
    type BottomNavigationBadgeProps,
  } from '@hamur/ui-svelte/bottom-navigation'
  import { bottomNavigationBadgeClassName } from '../../styles/bottom-navigation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BottomNavigationBadgeProps & { class?: ClassValue } = $props()
</script>

<BottomNavigationPrimitive.Badge
  bind:ref
  data-slot="bottom-navigation-item-badge"
  class={cn(bottomNavigationBadgeClassName, className)}
  {...restProps}
/>
