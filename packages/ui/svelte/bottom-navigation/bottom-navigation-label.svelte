<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    BottomNavigation as BottomNavigationPrimitive,
    type BottomNavigationLabelProps,
  } from '@hamur/ui-svelte/bottom-navigation'
  import { bottomNavigationLabelClassName } from '../../styles/bottom-navigation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BottomNavigationLabelProps & { class?: ClassValue } = $props()
</script>

<BottomNavigationPrimitive.Label
  bind:ref
  data-slot="bottom-navigation-item-label"
  class={cn(bottomNavigationLabelClassName, className)}
  {...restProps}
/>
