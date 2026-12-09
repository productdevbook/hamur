<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Breadcrumb as BreadcrumbPrimitive,
    type BreadcrumbEllipsisProps,
  } from '@hamur/ui-svelte/breadcrumb'
  import {
    breadcrumbEllipsisClassName,
    breadcrumbEllipsisLabelClassName,
  } from '../../styles/breadcrumb.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BreadcrumbEllipsisProps & { class?: ClassValue } = $props()
</script>

<BreadcrumbPrimitive.Ellipsis
  bind:ref
  data-slot="breadcrumb-ellipsis"
  role="presentation"
  class={cn(breadcrumbEllipsisClassName, className)}
  {...restProps}
>
  <!-- shadcn's `IconPlaceholder` (lucide `MoreHorizontalIcon`) as an inline SVG. -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
  </svg>
  <span class={breadcrumbEllipsisLabelClassName}>More</span>
</BreadcrumbPrimitive.Ellipsis>
