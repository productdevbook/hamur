<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { SectionNav as SectionNavPrimitive, type SectionNavLinkProps } from '@hamur/ui-svelte/section-nav'
  import { sectionNavLinkClassName } from '../../styles/section-nav.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SectionNavLinkProps & { class?: ClassValue } = $props()
</script>

<SectionNavPrimitive.Link
  bind:ref
  data-slot="section-nav-item-link"
  class={cn(sectionNavLinkClassName, className)}
  {...restProps}
/>
