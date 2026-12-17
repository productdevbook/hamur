<script lang="ts" module>
  import { skipNavLinkClassName } from '../../styles/skip-nav-link.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SkipNavLink as SkipNavLinkPrimitive,
    type SkipNavLinkProps,
  } from '@hamur/ui-svelte/skip-nav-link'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SkipNavLinkProps & { class?: ClassValue } = $props()
</script>

<SkipNavLinkPrimitive
  bind:ref
  data-slot="skip-nav-link"
  class={cn(skipNavLinkClassName, className)}
  {...restProps}
/>
