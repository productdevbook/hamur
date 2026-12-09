<script lang="ts">
  import {
    paginationIconClassName,
    paginationLabelClassName,
    paginationPreviousClassName,
  } from '../../styles/pagination.ts'
  import { cn } from '../../styles/utils.ts'
  import PaginationLink, { type PaginationLinkProps } from './pagination-link.svelte'

  let {
    ref = $bindable(null),
    class: className,
    text = 'Previous',
    ...restProps
  }: PaginationLinkProps & { text?: string } = $props()
</script>

<PaginationLink
  bind:ref
  aria-label="Go to previous page"
  size="default"
  class={cn(paginationPreviousClassName, className)}
  {...restProps}
>
  <!-- shadcn's `IconPlaceholder` (lucide `ChevronLeftIcon`) as an inline SVG. -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    data-icon="inline-start"
    class={paginationIconClassName}
  >
    <path d="m15 18-6-6 6-6" />
  </svg>
  <span class={paginationLabelClassName}>{text}</span>
</PaginationLink>
