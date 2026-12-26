<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    BottomNavigation as BottomNavigationPrimitive,
    type BottomNavigationListProps,
  } from '@hamur/ui-svelte/bottom-navigation'
  import { bottomNavigationListClassName } from '../../styles/bottom-navigation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BottomNavigationListProps & { class?: ClassValue } = $props()
</script>

<BottomNavigationPrimitive.List
  bind:ref
  data-slot="bottom-navigation-list"
  class={cn(bottomNavigationListClassName, className)}
  {...restProps}
/>
