<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Breadcrumb as BreadcrumbPrimitive,
    type BreadcrumbSeparatorProps,
  } from '@hamur/ui-svelte/breadcrumb'
  import {
    breadcrumbSeparatorClassName,
    breadcrumbSeparatorIconClassName,
  } from '../../styles/breadcrumb.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: BreadcrumbSeparatorProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['li'] | null } = $props()
</script>

<BreadcrumbPrimitive.Separator
  bind:ref
  data-slot="breadcrumb-separator"
  role="presentation"
  class={cn(breadcrumbSeparatorClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <!-- shadcn's `IconPlaceholder` (lucide `ChevronRightIcon`) as an inline SVG. -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={breadcrumbSeparatorIconClassName}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  {/if}
</BreadcrumbPrimitive.Separator>
