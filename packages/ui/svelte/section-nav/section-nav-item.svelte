<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { SectionNav as SectionNavPrimitive, type SectionNavItemProps } from '@hamur/ui-svelte/section-nav'
  import { sectionNavItemClassName } from '../../styles/section-nav.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SectionNavItemProps & { class?: ClassValue } = $props()
</script>

<SectionNavPrimitive.Item
  bind:ref
  data-slot="section-nav-item"
  class={cn(sectionNavItemClassName, className)}
  {...restProps}
/>
