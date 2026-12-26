<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { SectionNav as SectionNavPrimitive, type SectionNavListProps } from '@hamur/ui-svelte/section-nav'
  import { sectionNavListClassName } from '../../styles/section-nav.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SectionNavListProps & { class?: ClassValue } = $props()
</script>

<SectionNavPrimitive.List
  bind:ref
  data-slot="section-nav-list"
  class={cn(sectionNavListClassName, className)}
  {...restProps}
/>
