<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    InfiniteScroll as InfiniteScrollPrimitive,
    type InfiniteScrollErrorProps,
  } from '@hamur/ui-svelte/infinite-scroll'
  import { infiniteScrollErrorClassName, infiniteScrollErrorIconClassName } from '../../styles/infinite-scroll.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: InfiniteScrollErrorProps & { class?: ClassValue } = $props()
</script>

<InfiniteScrollPrimitive.Error
  bind:ref
  data-slot="infinite-scroll-error"
  class={cn(infiniteScrollErrorClassName, className)}
  {...restProps}
>
  <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={infiniteScrollErrorIconClassName}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  {@render children?.()}
</InfiniteScrollPrimitive.Error>
