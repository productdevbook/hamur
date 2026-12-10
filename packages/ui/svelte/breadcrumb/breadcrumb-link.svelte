<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Breadcrumb as BreadcrumbPrimitive,
    type BreadcrumbLinkProps,
  } from '@hamur/ui-svelte/breadcrumb'
  import { breadcrumbLinkClassName } from '../../styles/breadcrumb.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: BreadcrumbLinkProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['a'] | null } = $props()
</script>

<BreadcrumbPrimitive.Link
  bind:ref
  data-slot="breadcrumb-link"
  class={cn(breadcrumbLinkClassName, className)}
  {...restProps}
/>
