<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    BottomNavigation as BottomNavigationPrimitive,
    type BottomNavigationItemProps,
  } from '@hamur/ui-svelte/bottom-navigation'
  import { bottomNavigationItemClassName } from '../../styles/bottom-navigation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BottomNavigationItemProps & { class?: ClassValue } = $props()
</script>

<BottomNavigationPrimitive.Item
  bind:ref
  data-slot="bottom-navigation-item"
  class={cn(bottomNavigationItemClassName, className)}
  {...restProps}
/>
