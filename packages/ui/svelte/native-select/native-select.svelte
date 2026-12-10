<script lang="ts">
  import type { HTMLSelectAttributes } from 'svelte/elements'
  import {
    nativeSelectClassName,
    nativeSelectIconClassName,
    nativeSelectWrapperClassName,
  } from '../../styles/native-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    size = 'default',
    children,
    ...restProps
  }: Omit<HTMLSelectAttributes, 'size'> & {
    ref?: HTMLSelectElement | null
    size?: 'sm' | 'default'
  } = $props()
</script>

<div
  class={cn(nativeSelectWrapperClassName, className)}
  data-slot="native-select-wrapper"
  data-size={size}
>
  <select
    bind:this={ref}
    data-slot="native-select"
    data-size={size}
    class={nativeSelectClassName}
    {...restProps}
  >
    {@render children?.()}
  </select>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class={nativeSelectIconClassName}
    aria-hidden="true"
    data-slot="native-select-icon"
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
</div>
