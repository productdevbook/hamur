<script lang="ts">
  import {
    paginationIconClassName,
    paginationLabelClassName,
    paginationNextClassName,
  } from '../../styles/pagination.ts'
  import { cn } from '../../styles/utils.ts'
  import PaginationLink, { type PaginationLinkProps } from './pagination-link.svelte'

  let {
    ref = $bindable(null),
    class: className,
    text = 'Next',
    ...restProps
  }: PaginationLinkProps & { text?: string } = $props()
</script>

<PaginationLink
  bind:ref
  aria-label="Go to next page"
  size="default"
  class={cn(paginationNextClassName, className)}
  {...restProps}
>
  <span class={paginationLabelClassName}>{text}</span>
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
    data-icon="inline-end"
    class={paginationIconClassName}
  >
    <path d="m9 18 6-6-6-6" />
  </svg>
</PaginationLink>
