<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Avatar as AvatarPrimitive,
    type AvatarFallbackProps,
  } from '@hamur/ui-svelte/avatar'
  import { avatarFallbackClassName } from '../../styles/avatar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AvatarFallbackProps & { class?: ClassValue } = $props()
</script>

<AvatarPrimitive.Fallback
  bind:ref
  data-slot="avatar-fallback"
  class={cn(avatarFallbackClassName, className)}
  {...restProps}
/>
