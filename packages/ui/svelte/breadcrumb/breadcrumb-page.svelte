<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Breadcrumb as BreadcrumbPrimitive,
    type BreadcrumbPageProps,
  } from '@hamur/ui-svelte/breadcrumb'
  import { breadcrumbPageClassName } from '../../styles/breadcrumb.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BreadcrumbPageProps & { class?: ClassValue } = $props()
</script>

<BreadcrumbPrimitive.Page
  bind:ref
  data-slot="breadcrumb-page"
  class={cn(breadcrumbPageClassName, className)}
  {...restProps}
/>
