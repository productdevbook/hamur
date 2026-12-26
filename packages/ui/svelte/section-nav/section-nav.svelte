<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { SectionNav as SectionNavPrimitive, type SectionNavRootProps } from '@hamur/ui-svelte/section-nav'
  import { sectionNavClassName } from '../../styles/section-nav.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SectionNavRootProps & { class?: ClassValue } = $props()
</script>

<SectionNavPrimitive.Root
  bind:ref
  data-slot="section-nav"
  class={cn(sectionNavClassName, className)}
  {...restProps}
/>
