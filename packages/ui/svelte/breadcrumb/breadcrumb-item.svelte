<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Breadcrumb as BreadcrumbPrimitive,
    type BreadcrumbItemProps,
  } from '@hamur/ui-svelte/breadcrumb'
  import { breadcrumbItemClassName } from '../../styles/breadcrumb.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BreadcrumbItemProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['li'] | null } = $props()
</script>

<BreadcrumbPrimitive.Item
  bind:ref
  data-slot="breadcrumb-item"
  class={cn(breadcrumbItemClassName, className)}
  {...restProps}
/>
