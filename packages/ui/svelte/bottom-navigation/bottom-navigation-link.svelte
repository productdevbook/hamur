<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    BottomNavigation as BottomNavigationPrimitive,
    type BottomNavigationLinkProps,
  } from '@hamur/ui-svelte/bottom-navigation'
  import { bottomNavigationLinkClassName } from '../../styles/bottom-navigation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BottomNavigationLinkProps & { class?: ClassValue } = $props()
</script>

<BottomNavigationPrimitive.Link
  bind:ref
  data-slot="bottom-navigation-item-link"
  class={cn(bottomNavigationLinkClassName, className)}
  {...restProps}
/>
