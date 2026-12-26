<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SectionNav as SectionNavPrimitive,
    type SectionNavIndicatorProps,
  } from '@hamur/ui-svelte/section-nav'
  import { sectionNavIndicatorClassName } from '../../styles/section-nav.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SectionNavIndicatorProps & { ref?: HTMLLIElement | null; class?: ClassValue } = $props()
</script>

<SectionNavPrimitive.Indicator
  bind:ref
  data-slot="section-nav-indicator"
  class={cn(sectionNavIndicatorClassName, className)}
  {...restProps}
/>
