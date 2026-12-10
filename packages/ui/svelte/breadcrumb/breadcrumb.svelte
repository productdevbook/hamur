<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Breadcrumb as BreadcrumbPrimitive,
    type BreadcrumbRootProps,
  } from '@hamur/ui-svelte/breadcrumb'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BreadcrumbRootProps & { class?: ClassValue } = $props()
</script>

<BreadcrumbPrimitive.Root
  bind:ref
  aria-label="breadcrumb"
  data-slot="breadcrumb"
  class={cn(className)}
  {...restProps}
/>
