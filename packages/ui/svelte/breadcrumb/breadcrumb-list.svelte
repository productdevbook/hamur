<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Breadcrumb as BreadcrumbPrimitive,
    type BreadcrumbListProps,
  } from '@hamur/ui-svelte/breadcrumb'
  import { breadcrumbListClassName } from '../../styles/breadcrumb.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BreadcrumbListProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['ol'] | null } = $props()
</script>

<BreadcrumbPrimitive.List
  bind:ref
  data-slot="breadcrumb-list"
  class={cn(breadcrumbListClassName, className)}
  {...restProps}
/>
